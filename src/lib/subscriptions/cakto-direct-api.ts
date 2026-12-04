import {caktoTransport,CaktoReadError,orderUuid,record} from "./cakto-api.ts";
import type {CheckoutOffer} from "./checkout-contract.ts";
import type {DirectMethod} from "./direct-contract.ts";
import {validateDirectFees} from "./direct-fees.ts";
export function caktoDirectApi(env:Record<string,string|undefined>,transport:typeof fetch=fetch){
 const {json,token}=caktoTransport(env,transport);
 return {
  async findPixOrder(product:string,reference:string,createdAt:string){
   const start=Date.parse(createdAt);
   if(!Number.isFinite(start)||!(/^[a-f0-9]{64}$/).test(reference))throw Error("invalid_input");
   const access=await token();
   const query=new URLSearchParams({product,paymentMethod:"pix",createdAt__gte:new Date(start-60000).toISOString(),createdAt__lt:new Date(start+86400000).toISOString(),limit:"50",ordering:"-createdAt"});
   const list=await json(`orders/?${query}`,{method:"GET",headers:{Authorization:`Bearer ${access}`}},1024*1024,"orders_list");
   if(!Array.isArray(list.results))throw Error("provider_response_unconfirmed");
   const matches=list.results.map(record).filter(row=>row.sck===reference&&row.paymentMethod==="pix"&&record(row.product).id===product);
   if(matches.length!==1)return null;
   const id=matches[0].id;
   return typeof id==="string"?orderUuid(id):null;
  },
  async order(id:string){
   orderUuid(id);
   const access=await token();
   return json(`orders/${id}/`,{method:"GET",headers:{Authorization:`Bearer ${access}`}},1024*1024,"order");
  },
  async validateOffer(offer:CheckoutOffer,method:DirectMethod){
   const access=await token(),options={method:"GET",headers:{Authorization:`Bearer ${access}`}};
   const o=await json(`offers/${offer.offerId}/`,options,65536,"offer");
   if(o.id!==offer.offerId||o.product!==offer.productId||o.status!=="active"||o.currency!=="BRL"||Number(o.price)!==22.99||o.type!=="subscription"||o.recurrence_period!==30||o.quantity_recurrences!==-1)throw Error("direct_offer_changed");
   const p=await json(`products/${offer.productId}/`,options,262144,"product");
   if(p.id!==offer.productId||!Array.isArray(p.paymentMethods)||!p.paymentMethods.includes(method))throw Error("direct_method_unavailable");
   validateDirectFees(await json("fees/",options,65536,"fees"),method);
  },
  async create(payload:unknown,idempotency:string){
   if(!/^[a-f0-9-]{36}$/i.test(idempotency))throw Error("invalid_input");
   const access=await token();
   return json("payments/",{method:"POST",headers:{Authorization:`Bearer ${access}`,"Content-Type":"application/json","X-Idempotency-Key":idempotency},body:JSON.stringify(payload)},65536,"payment",30000);
  },
 };
}
export function definitePaymentRejection(error:unknown){return error instanceof CaktoReadError&&error.operation==="payment"&&[400,401,403,404,422].includes(error.status??0);}
export function directOrderState(value:unknown,expected:{id:string;reference:string;product:string}){
 const r=record(value);if(r.id!==expected.id||r.sck!==expected.reference||record(r.product).id!==expected.product)throw Error("provider_response_unconfirmed");
 return r.status==="paid"?"paid":["refused","declined","expired","canceled","cancelled","refunded","chargedback"].includes(String(r.status))?"failed":null;
}
