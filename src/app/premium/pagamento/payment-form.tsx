"use client";
import {useCallback,useEffect,useRef,useState,type FormEvent} from "react";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {ArrowLeft,Check,Copy,CreditCard,LockKeyhole,QrCode} from "lucide-react";
import {validCpf,type DirectMethod,type DirectState} from "@/lib/subscriptions/direct-contract";
import CheckoutAction from "../checkout-action";
import {prepareRisk,retainRisk,tokenizeCard,validCard} from "./card-sdk";
import styles from "./payment.module.css";

const labels:Record<Exclude<DirectMethod,"pix_auto">,string>={pix:"Pix",credit_card:"Cartão"};
export default function PaymentForm({enabled,email,clientId,preview,allowNew=Boolean(preview)}:{enabled:boolean;allowNew?:boolean;email:string;clientId:string;preview?:{code:string;qrImage:string}}){
 const router=useRouter(),lock=useRef(false),clock=useRef({server:0,local:0}),form=useRef<HTMLFormElement>(null);
 const stateRevision=useRef(0);
 const [state,setState]=useState<DirectState|null>(preview?{status:"empty",hasPremium:false,serverNow:""}:null),[method,setMethod]=useState<Exclude<DirectMethod,"pix_auto">>("pix"),[busy,setBusy]=useState(false),[error,setError]=useState(""),[remaining,setRemaining]=useState(0),[copied,setCopied]=useState(false);
 const cardActive=!preview&&enabled&&allowNew&&method==="credit_card"&&(state?.status==="empty"||state?.status==="failed");
 useEffect(()=>{
  if(!cardActive)return;let active=true;const risk=retainRisk(clientId);
  void risk.ready.catch(()=>{if(active)setError("Não foi possível iniciar a proteção do cartão. Escolha Pix ou tente novamente.");});
  return()=>{active=false;risk.release();};
 },[cardActive,clientId]);
 const accept=useCallback((value:DirectState)=>{
  if(!value||!["empty","processing","unknown","awaiting","paid","failed","complete"].includes(value.status)||typeof value.hasPremium!=="boolean"||!Number.isFinite(Date.parse(value.serverNow)))throw Error("unavailable");
  stateRevision.current++;
  clock.current={server:Date.parse(value.serverNow),local:performance.now()};
  setRemaining(value.expiresAt?Math.max(0,Math.ceil((Date.parse(value.expiresAt)-clock.current.server)/1000)):0);
  setState(value);
  if(value.hasPremium)router.replace("/premium/estudos");
 },[router]);
 const load=useCallback(async()=>{
  const revision=stateRevision.current;
  const r=await fetch("/api/premium/payment",{cache:"no-store",redirect:"error",signal:AbortSignal.timeout(10000)});
  if(r.status===401){router.replace("/login");return;}if(!r.ok)throw Error("unavailable");
  const value=await r.json();
  if(stateRevision.current===revision)accept(value);
 },[accept,router]);
 useEffect(()=>{
  if(preview)return;
  let alive=true;const started=performance.now();
  const check=()=>{if(alive&&document.visibilityState==="visible")void load().catch(()=>{if(alive)setError("Não foi possível consultar o pagamento. Atualize o status antes de continuar.");});};
  check();const timer=setInterval(()=>{if(performance.now()-started<900000)check();else clearInterval(timer);},15000);
  return()=>{alive=false;clearInterval(timer);};
 },[enabled,load,preview]);
 useEffect(()=>{
  if(!state?.expiresAt)return;const expiry=Date.parse(state.expiresAt);
  const tick=()=>setRemaining(Math.max(0,Math.ceil((expiry-clock.current.server-(performance.now()-clock.current.local))/1000)));
  tick();const timer=setInterval(tick,1000);return()=>clearInterval(timer);
 },[state]);
 async function send(command:unknown){
  const r=await fetch("/api/premium/payment",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(command),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(55000)});
  if(r.status===401){router.replace("/login");return;}
  const value=await r.json();if(!r.ok)throw Error(["direct_fees_changed","direct_card_interest_unconfirmed","direct_method_unavailable"].includes(value.error)?"Esta forma de pagamento está indisponível nas condições anunciadas. Não foi enviada nova cobrança. Consulte o status ou fale com o suporte.":value.error==="checkout_rate_limited"?"Aguarde antes de tentar novamente.":value.error==="invalid_input"?"Confira os dados preenchidos.":"Não foi possível concluir. Consulte o status antes de tentar novamente.");accept(value);
 }
 async function action(kind:"resume"|"refresh"){
  if(lock.current)return;lock.current=true;setBusy(true);setError("");
  try{await send({action:kind});}catch(e){setError(e instanceof Error?e.message:"Não foi possível consultar o status.");}finally{lock.current=false;setBusy(false);}
 }
 function previewPix(){
  if(!preview||method==="credit_card")return;
  const now=Date.now();
  setCopied(false);
  setError("");
  accept({status:"awaiting",method,qrCode:preview.code,qrImage:preview.qrImage,expiresAt:new Date(now+300000).toISOString(),serverNow:new Date(now).toISOString(),hasPremium:false});
 }
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(preview||!allowNew||lock.current||!state||!["empty","failed"].includes(state.status))return;
  const element=event.currentTarget;if(!element.reportValidity())return;
  lock.current=true;setBusy(true);setError("");let dispatched=false;
  try{
   const fields=new FormData(element),text=(key:string)=>String(fields.get(key)??"").trim(),digits=(key:string)=>text(key).replace(/\D/g,"");
   const cpf=digits("cpf"),phone=digits("phone");if(!validCpf(cpf)||!/^\d{10,11}$/.test(phone))throw Error("Confira o CPF e o telefone com DDD.");
   let fingerprint=sessionStorage.getItem("meta-payment-device");if(!fingerprint){fingerprint=crypto.randomUUID();sessionStorage.setItem("meta-payment-device",fingerprint);}
   const command:Record<string,unknown>={action:"create",method,name:text("name"),cpf,phone:"55"+phone,fingerprint};
   if(method==="credit_card"){
    const number=digits("number"),month=text("expMonth"),year=text("expYear"),cvv=digits("cvc"),holder=text("holderName");
    if(!validCard(number,month,year,cvv)||holder.length<3)throw Error("Confira os dados e a validade do cartão.");
    const sdk=await prepareRisk(clientId);await sdk.completeAntifraudProfile();
    command.antifraud=sdk.getAntifraudReference();
    try{command.cardToken=await tokenizeCard(clientId,{holderName:holder,number,expMonth:month,expYear:"20"+year,cvv});}
    finally{for(const name of ["number","cvc"]){const field=element.elements.namedItem(name);if(field instanceof HTMLInputElement)field.value="";}}
   }
   dispatched=true;await send(command);
  }catch(e){
   setError(e instanceof Error&&e.message!=="card_unavailable"?e.message:"Não foi possível validar o cartão. Confira os dados ou escolha Pix.");
   if(dispatched){setState(null);try{await load();}catch{/* Form remains locked until authoritative status is read. */}}
  }finally{lock.current=false;setBusy(false);}
 }
 const pending=state&&["processing","unknown","awaiting","paid"].includes(state.status),canPay=state&&["empty","failed"].includes(state.status);
 const pixDeadline=state?.status==="awaiting"&&state.expiresAt
  ? new Intl.DateTimeFormat("pt-BR",{dateStyle:"short",timeStyle:"short",timeZone:"America/Sao_Paulo"}).format(new Date(state.expiresAt))
  : null;
 return <main className={styles.page}><Link className={styles.back} href={preview?"/premium/preview":"/premium"}><ArrowLeft size={17} aria-hidden="true"/> Voltar ao plano</Link><header><h1>Assinar Premium</h1>{preview&&<p>Simulação de contratação. O QR Code gerado é demonstrativo e não permite pagamento.</p>}</header><div className={styles.layout}>
  <section className={styles.panel} aria-labelledby="payment-heading"><h2 id="payment-heading">Pagamento</h2>
   {preview&&<p><Link href="/premium/preview?state=confirmed">Ver animação de compra confirmada</Link></p>}
   {<>
    {!state&&<p role="status">Consultando seu pagamento…</p>}
    {state?.hasPremium&&<p role="status">Premium confirmado. Abrindo seus estudos…</p>}
    {pending&&<div className={styles.status}>
     <h3>{preview?`${labels[method]} de teste`:state.status==="paid"?"Pagamento recebido":state.qrCode?"Conclua no aplicativo do seu banco":state.status==="unknown"&&state.method==="pix"?"Aguardando confirmação da Cakto":"Conferindo seu pagamento"}</h3>
     <p>{preview?"Confira o QR Code, o contador e o botão de copiar.":state.status==="paid"?"Recebemos seu pagamento. A liberação do Premium na sua conta pode levar alguns minutos.":state.qrCode?state.method==="pix_auto"?"Confira o valor e a autorização das cobranças mensais no banco. Autorizar o Pix Automático, por si só, não libera o Premium.":"Confira o valor e o destinatário antes de pagar.":"Não inicie outro pagamento enquanto verificamos esta tentativa."}</p>
     {state.status==="awaiting"&&state.method==="pix"&&<p>Depois de pagar, a confirmação pode levar alguns minutos. Aguarde antes de tentar pagar novamente.</p>}
     {pixDeadline&&<>
      {/* Locally generated QR; never loaded from a third-party image service. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {remaining>0&&state.qrImage&&<img className={styles.qr} src={state.qrImage} width="256" height="256" alt={preview?"QR Code demonstrativo":"Código QR do seu pagamento Pix"}/>}
      <p><strong>Vencimento</strong> {pixDeadline} (horário de Brasília)</p>
      <p>{remaining>0?`Tempo restante: ${Math.floor(remaining/60)}:${String(remaining%60).padStart(2,"0")}`:preview?"Código de teste expirado.":"O prazo deste código terminou. Atualize o status para conferir o pagamento."}</p>
      {remaining>0&&state.qrCode&&<div className={styles.pixCopy}>
       <p aria-label="Código Pix copia e cola">{state.qrCode}</p>
       <button className={styles.copyButton} type="button" aria-label={copied?"Código Pix copiado":"Copiar código Pix"} onClick={async()=>{try{await navigator.clipboard.writeText(state.qrCode!);setCopied(true);setError("");}catch{setError("Selecione e copie o código Pix ao lado.");}}}>
        {copied?<Check size={16} aria-hidden="true"/>:<Copy size={16} aria-hidden="true"/>}
        <span aria-live="polite">{copied?"Copiado":"Copiar"}</span>
       </button>
      </div>}
     </>}
     {!preview&&<>
     {enabled&&state.status==="unknown"&&state.canResume&&<button className={styles.primary} disabled={busy} onClick={()=>action("resume")}>{state.method==="pix"?"Tentar recuperar o código Pix":"Retomar a mesma tentativa"}</button>}
     {state.status==="unknown"&&state.method==="pix"&&<p>O código aparece aqui assim que a Cakto o enviar. Você também pode conferir o e-mail da compra. Use o código da mesma tentativa.</p>}
     <button className={styles.secondary} disabled={busy} onClick={()=>action("refresh")}>{busy?"Consultando…":"Atualizar status"}</button>
     {state.method==="pix"&&state.status!=="paid"&&<>
      <Link className={styles.back} href="/dashboard">Sair do pagamento</Link>
      <p>Se você desistiu, deixe o Pix vencer. Sair desta tela não invalida o código no banco.</p>
     </>}
     <Link href="/suporte">Já pagou ou precisa de ajuda?</Link>
     </>}
    </div>}
    {(!enabled||!allowNew)&&canPay&&<><p>Conclua sua assinatura no checkout seguro da Cakto.</p><CheckoutAction/></>}
    {enabled&&allowNew&&canPay&&<form ref={form} onSubmit={submit}>
     {state.status==="failed"&&<p role="status">Pagamento não concluído. Confira os dados ou escolha outro método.</p>}
     <fieldset disabled={busy}><legend>Como você quer pagar?</legend><div className={styles.methods}>{(Object.keys(labels) as Array<keyof typeof labels>).map(value=>{
      const Icon=value==="credit_card"?CreditCard:QrCode;
      return <label key={value} data-selected={method===value}><input type="radio" name="method" value={value} checked={method===value} onChange={()=>{setMethod(value);setError("");}}/><Icon size={20} aria-hidden="true"/>{labels[value]}</label>;
     })}</div></fieldset>
     <p>{method==="pix"?"Pagamento da mensalidade atual. No Pix comum, siga as instruções da Cakto para renovar.":"Cobrança mensal no cartão, até o cancelamento. Os dados do cartão são enviados diretamente à Cakto."}</p>
     <fieldset disabled={busy||Boolean(preview)} className={styles.fields}><legend>Dados de quem paga</legend>
      <label>Nome completo<input name="name" autoComplete="name" required minLength={3} maxLength={120}/></label>
      <label>Conta que receberá o Premium<input value={email} readOnly autoComplete="off"/></label>
      <div className={styles.pair}><label>CPF<input name="cpf" inputMode="numeric" autoComplete="off" required maxLength={14} onBlur={event=>event.currentTarget.setCustomValidity(validCpf(event.currentTarget.value.replace(/\D/g,""))?"":"Confira o CPF.")} onInput={event=>event.currentTarget.setCustomValidity("")}/></label><label>Telefone com DDD<input name="phone" type="tel" autoComplete="tel-national" required minLength={10} maxLength={16}/></label></div>
      {method==="credit_card"&&<><label>Nome no cartão<input name="holderName" autoComplete="cc-name" required minLength={3} maxLength={120}/></label><label>Número do cartão<input name="number" inputMode="numeric" autoComplete="cc-number" required minLength={13} maxLength={23}/></label><div className={styles.pair}><label>Validade<div className={styles.expiry}><input name="expMonth" aria-label="Mês de validade" placeholder="MM" pattern="0[1-9]|1[0-2]" inputMode="numeric" autoComplete="cc-exp-month" maxLength={2} required/><span>/</span><input name="expYear" aria-label="Ano de validade, dois dígitos" placeholder="AA" pattern="[0-9]{2}" inputMode="numeric" autoComplete="cc-exp-year" maxLength={2} required/></div></label><label>Código de segurança<input name="cvc" type="password" inputMode="numeric" autoComplete="cc-csc" pattern="[0-9]{3,4}" maxLength={4} required/></label></div><p>A Cakto utiliza verificações de segurança do dispositivo para prevenir fraudes no pagamento com cartão. <Link href="/privacidade">Saiba mais</Link>.</p></>}
      <label className={styles.agreement}><input type="checkbox" required/>Li os termos e autorizo a assinatura de R$ 23,98/mês conforme a forma de pagamento escolhida.</label>
      <button className={styles.primary} type="submit" aria-busy={busy}>{busy?"Processando…":method==="credit_card"?"Assinar por R$ 23,98/mês":"Gerar Pix · R$ 23,98"}</button>
     </fieldset>
     {preview&&method!=="credit_card"&&<button className={styles.primary} type="button" onClick={previewPix}>Gerar Pix de teste</button>}
    </form>}
   </>}
   {error&&<div role="alert" className={styles.error}><p>{error}</p>{!state&&<button className={styles.secondary} onClick={()=>void load().catch(()=>setError("Consulta indisponível. Tente novamente em instantes."))}>Consultar novamente</button>}</div>}
  </section>
  <aside className={styles.summary} aria-labelledby="payment-summary">
   <div className={styles.summaryPrice}>
    <h2 id="payment-summary">Meta Aprovação Premium</h2>
    <p><strong>R$ 23,98</strong> por mês</p>
    <p>Renovação mensal até o cancelamento.</p>
   </div>
   <div className={styles.summaryDetails}>
    <p className={styles.provider}><LockKeyhole size={17} aria-hidden="true"/> Pagamento processado pela Cakto</p>
    <p>Menor de idade? Contrate com seu responsável.</p>
    <details><summary>Como cancelo?</summary><p>Solicite o cancelamento de futuras renovações pelo <Link href="/suporte">suporte</Link>, usando o e-mail da compra. Para reembolso, consulte os <Link href="/termos">termos</Link>.</p></details>
    <details><summary>Quando o acesso é liberado?</summary><p>Após a confirmação e vinculação do pagamento à sua conta.</p></details>
    <nav aria-label="Informações do pagamento"><Link href="/termos">Termos</Link><Link href="/privacidade">Privacidade</Link><Link href="/suporte">Suporte</Link></nav>
   </div>
  </aside>
 </div></main>;
}
