import {randomUUID} from "node:crypto";
import {directPayload,providerDirectResult,reconciledPixResult,type DirectInput,type DirectMethod,type DirectState} from "./direct-contract.ts";
import {openPayment,sealPayment} from "./direct-crypto.ts";
import {definitePaymentRejection,directOrderState} from "./cakto-direct-api.ts";
import {CaktoReadError,orderUuid,record} from "./cakto-api.ts";
import type {CheckoutOffer} from "./checkout-contract.ts";
type Attempt={id:string;reference:string;method:DirectMethod;state:Exclude<DirectState["status"],"empty">;payload:string|null;payload_hash:string;order_id:string|null;qr_code:string|null;qr_expires_at:string|null;created_at:string;intent_expires_at?:string};
type User={id:string;email:string};
type Dependencies={rpc:(name:string,args:Record<string,unknown>)=>Promise<unknown>;access:(user:string)=>Promise<{hasPremium:boolean}>;intent:(user:string,offer:CheckoutOffer)=>Promise<unknown>;offer:()=>CheckoutOffer;validate:(offer:CheckoutOffer,method:DirectMethod)=>Promise<void>;create:(payload:unknown,key:string)=>Promise<unknown>;order:(id:string)=>Promise<Record<string,unknown>>;findPixOrder:(product:string,reference:string,createdAt:string)=>Promise<string|null>;qr:(code:string)=>Promise<string>;secret:string;now:()=>number};
export function directService(deps:Dependencies){
 const read=async(user:string)=>(await deps.rpc("read_direct_checkout",{p_user_id:user})) as Attempt|null;
 async function view(user:string):Promise<DirectState>{
  const access=await deps.access(user),base={hasPremium:access.hasPremium,serverNow:new Date(deps.now()).toISOString()};
  if(access.hasPremium)return {...base,status:"complete"};
  const row=await read(user);
  if(!row)return {...base,status:"empty"};
  const expiresAt=row.state==="awaiting" ? row.qr_expires_at : null;
  const qrCode=expiresAt&&Date.parse(expiresAt)>deps.now() ? row.qr_code : null;
  // The copy-and-paste code is still usable if image rendering fails.
  const qrImage=qrCode ? await deps.qr(qrCode).catch(()=>undefined) : undefined;
  return {...base,status:row.state,method:row.method,...(row.state==="unknown"?{canResume:!!row.payload&&Date.parse(row.intent_expires_at??"")>deps.now()&&deps.now()-Date.parse(row.created_at)<23*3600000}:{}),...(expiresAt?{expiresAt}:{}),...(qrCode?{qrCode,qrImage}:{})};
 }
 async function execute(user:User,input:DirectInput):Promise<DirectState>{
  if((await deps.access(user.id)).hasPremium){
   if(input.action==="refresh")return {status:"complete",hasPremium:true,serverNow:new Date(deps.now()).toISOString()};
   throw Error("already_premium");
  }
  const existing=await read(user.id);
  if(input.action==="refresh"){
   const unknownPix=existing?.state==="unknown"&&existing.method==="pix";
   if(existing&&(unknownPix||(existing.order_id&&["awaiting","paid"].includes(existing.state)))){
    const offer=deps.offer();
    if(!await deps.rpc("claim_direct_refresh",{p_user_id:user.id,p_id:existing.id}))return view(user.id);
    const orderId=existing.order_id??await deps.findPixOrder(offer.productId,existing.reference,existing.created_at);
    if(!orderId)return view(user.id);
    const order=await deps.order(orderId);
    const state=directOrderState(order,{id:orderId,reference:existing.reference,product:offer.productId});
    if(state)await deps.rpc("refresh_direct_checkout",{p_user_id:user.id,p_id:existing.id,p_order:orderId,p_state:state});
   }
   return view(user.id);
  }
  const offer=deps.offer(),lease=randomUUID();
  let result:{claimed:boolean;attempt:Attempt};
  if(input.action==="resume"){
   if(existing)await deps.validate(offer,existing.method);
   result=await deps.rpc("resume_direct_checkout",{p_user_id:user.id,p_lease:lease}) as typeof result;
  }
  else {
   if(existing&&["processing","unknown","awaiting","paid"].includes(existing.state))return view(user.id);
   await deps.validate(offer,input.method);
   const intent=await deps.intent(user.id,offer) as {reference:string};
   const payload=directPayload(input,user.email,offer.offerId,intent.reference),sealed=sealPayment(payload,deps.secret);
   result=await deps.rpc("begin_direct_checkout",{p_user_id:user.id,p_reference:intent.reference,p_method:input.method,p_payload:sealed.sealed,p_hash:sealed.hash,p_lease:lease}) as typeof result;
  }
  if(!result.claimed)return view(user.id);
  const row=result.attempt;
  const finish=(state:string,order:string|null=null,qr:string|null=null,expires:string|null=null)=>deps.rpc("finish_direct_checkout",{p_user_id:user.id,p_id:row.id,p_lease:lease,p_state:state,p_order:order,p_qr:qr,p_expires:expires});
  try{
   // Persisted ciphertext is reused byte-for-byte after network uncertainty.
   const payload=openPayment(row.payload!,row.payload_hash,deps.secret);
   const raw=await deps.create(payload,row.id);
   const expected={method:row.method,productId:offer.productId,offerId:offer.offerId};
   let confirmed;
   try{confirmed=providerDirectResult(raw,expected);}catch(error){
    if(row.method!=="pix")throw error;
    const id=record(raw).id;
    if(typeof id!=="string")throw error;
    console.warn("direct_checkout_pix_reconcile",{reason:error instanceof Error?error.message:"unknown",hasPix:!!record(raw).pix});
    confirmed=reconciledPixResult(raw,await deps.order(orderUuid(id)),{...expected,reference:row.reference});
   }
   await finish(confirmed.status,confirmed.orderId,confirmed.qrCode,confirmed.expiresAt);
  }catch(error){
   if(error instanceof CaktoReadError)console.warn("direct_checkout_provider_error",{operation:error.operation,status:error.status,reason:error.reason,timedOut:error.timedOut});
   else if(error instanceof Error&&["provider_pix_details_invalid","provider_response_unconfirmed"].includes(error.message))console.warn("direct_checkout_provider_error",{reason:error.message});
   // No new key after timeouts, 409, 429, 5xx, malformed result or failed persistence.
   // If finish fails, its lease expires into unknown and the same key is retained.
   try{await finish(definitePaymentRejection(error)?"failed":"unknown");}catch{/* Fail closed; never fabricate success. */}
  }
  return view(user.id);
 }
 return {view,execute};
}
