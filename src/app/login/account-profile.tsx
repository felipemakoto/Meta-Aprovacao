"use client";
import {useRef,useState,type FormEvent} from "react";
import Image from "next/image";
import {useRouter} from "next/navigation";
import {parseAccountCommand,parseAccountProfile,type AccountProfile,type AccountCommand} from "@/lib/account/contract";
import { Mail, Pencil, UserRound, X } from "lucide-react";
import styles from "./account-profile.module.css";

const messages:Record<string,string>={login_required:"Entre novamente para editar seu perfil.",invalid_input:"Use de 2 a 32 letras, números, espaços, pontos, hífens ou sublinhados no nome.",invalid_image:"Escolha uma foto JPG, PNG ou WebP válida, sem animação e de até 16 megapixels.",upload_too_large:"A foto deve ter no máximo 2 MB.",rate_limited:"Muitas alterações. Aguarde alguns minutos antes de tentar novamente."};
const emailErrors: Record<string, string> = {
 invalid_input:"Confira se você digitou um e-mail válido.",
 same_email:"Digite um endereço diferente do e-mail atual.",
 login_required:messages.login_required,
 rate_limited:messages.rate_limited,
};
const emailUnavailable="Não foi possível solicitar a troca. Confira o endereço e tente novamente.";

export default function AccountProfilePanel({email,pendingEmail,profile,preview=false,loading=false,profileError=false,disabled=false,onProfileChange}:{
 email:string;profile:AccountProfile|null;preview?:boolean;loading?:boolean;profileError?:boolean;disabled?:boolean;
 pendingEmail?:string;
 onProfileChange:(profile:AccountProfile)=>void;
}){
 const router=useRouter();
 const [nickname,setNickname]=useState(""),[busy,setBusy]=useState(false),[notice,setNotice]=useState(""),[error,setError]=useState("");
 const [emailDraft,setEmailDraft]=useState(""),[emailNotice,setEmailNotice]=useState(""),[emailError,setEmailError]=useState("");
 const [sendingEmail,setSendingEmail]=useState(false);
 const [previewPhoto,setPreviewPhoto]=useState<string|null>(null);
 const upload=useRef<HTMLInputElement>(null),lock=useRef(false),editor=useRef<HTMLDialogElement>(null);
 const photoSrc=previewPhoto??(profile?.avatarVersion?`/api/account/avatar?v=${profile.avatarVersion}`:null);
 function accept(data:AccountProfile,resetFields=true){onProfileChange(data);if(resetFields)setNickname(data.nickname);}
 async function send(command:AccountCommand){
  if(preview&&profile){
   try {
    const parsed=parseAccountCommand(command);
    return parsed.action==="save"?{...profile,nickname:parsed.nickname}:profile;
   } catch {throw Error(messages.invalid_input);}
  }
  const r=await fetch("/api/account/profile",{method:"POST",credentials:"same-origin",cache:"no-store",headers:{"Content-Type":"application/json"},body:JSON.stringify(command),signal:AbortSignal.timeout(25000)});
  const data=await r.json();if(!r.ok)throw Error(messages[data.error]??"Não foi possível salvar agora. Tente novamente.");return parseAccountProfile(data);
 }
 async function change(command:AccountCommand){
  if(lock.current)return;lock.current=true;setBusy(true);setError("");setNotice("");
  try{accept(await send(command),command.action==="save");setNotice(command.action==="save"?"Nome atualizado.":command.action==="avatar"?"":"Foto removida.");}
  catch(e){setError(e instanceof Error?e.message:"Não foi possível salvar agora.");}
  finally{lock.current=false;setBusy(false);}
 }
 async function photo(file:File|undefined){
  if(!file||lock.current)return;
  if(file.size>2097152){setError(messages.upload_too_large);return;}
  if(!["image/jpeg","image/png","image/webp"].includes(file.type)){setError(messages.invalid_image);return;}
  lock.current=true;setBusy(true);setError("");setNotice("");
  try{
   const image=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(Error("Não foi possível ler a foto."));reader.readAsDataURL(file);});
   if(preview)setPreviewPhoto(image);
   else accept(await send({action:"avatar",image:image.split(",")[1]}),false);
   setNotice(preview?"Foto alterada na prévia.":"Foto de perfil atualizada.");
  }catch(e){setError(e instanceof Error?e.message:"Não foi possível enviar a foto.");}
  finally{lock.current=false;setBusy(false);}
 }
 async function requestEmail(event: FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(lock.current)return;
  const nextEmail=emailDraft.trim();
  setEmailError("");
  setEmailNotice("");
  if(nextEmail.toLowerCase()===email.toLowerCase()){
   setEmailError(emailErrors.same_email);
   return;
  }
  lock.current=true;
  setSendingEmail(true);
  try{
   if(preview){
    setEmailNotice("Prévia da confirmação. Nenhuma mensagem foi enviada.");
    return;
   }
   const response=await fetch("/api/account/email",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:nextEmail}),signal:AbortSignal.timeout(20000)});
   const data=await response.json().catch(()=>null);
   if(!response.ok||!["updated","check_email"].includes(data?.status)){
    setEmailError(emailErrors[data?.error]??emailUnavailable);
    return;
   }
   setEmailDraft("");
   if(data.status==="updated"){
    setEmailNotice("E-mail atualizado.");
   }else{
    setEmailNotice("Confira as caixas de entrada do e-mail atual e do novo. Abra os links de confirmação neste navegador.");
   }
   router.refresh();
  }catch(e){
   setEmailError(e instanceof Error&&e.name==="TimeoutError"?"O envio demorou. Confira sua caixa de entrada antes de tentar novamente.":emailUnavailable);
  }finally{
   lock.current=false;
   setSendingEmail(false);
  }
 }
 const photoSettings=<section className={styles.photoSettings}>
  <div className={styles.photoActions}>
   <button type="button" className={styles.photoEdit} aria-label="Alterar foto" title="Alterar foto" disabled={!profile||busy||sendingEmail} onClick={()=>upload.current?.click()}>
    <span className={styles.avatar} aria-hidden="true">{photoSrc?
     <Image unoptimized src={photoSrc} width={50} height={50} alt=""/>:
     (profile?.nickname?.slice(0,1).toUpperCase()||"M")}</span>
    <Pencil className={styles.photoPencil} size={14} aria-hidden="true"/>
   </button>
  </div>
  <strong>{profile?.nickname||"Seu perfil"}</strong>
  {photoSrc&&<button type="button" className={styles.removePhoto} disabled={busy||sendingEmail} onClick={()=>{if(preview){setPreviewPhoto(null);setNotice("Foto removida na prévia.");}else void change({action:"remove_avatar"});}}>Remover foto</button>}
 </section>;
 return <section className={styles.profile} data-account-profile aria-label="Seu perfil" aria-busy={loading||busy}>
  <div className={styles.identity}>
   <div className={styles.avatar}>{photoSrc?<Image unoptimized src={photoSrc} width={88} height={88} alt="Sua foto de perfil"/>:<span aria-hidden="true">{profile?.nickname?.slice(0,1).toUpperCase()||"M"}</span>}</div>
   <div className={styles.who}><h2>{profile?.nickname||"Seu perfil"}</h2>{email&&<p>{email}</p>}</div>
   <button type="button" className={styles.edit} aria-haspopup="dialog" disabled={!profile||busy||disabled||sendingEmail} onClick={()=>{setNickname(profile?.nickname??"");setEmailDraft("");setEmailNotice("");setEmailError("");setError("");setNotice("");editor.current?.showModal();}}><Pencil size={16} aria-hidden="true"/>Editar perfil</button>
  </div>
  {loading&&<p role="status">Carregando perfil…</p>}
  {profileError&&<p className={styles.error} role="alert">Não foi possível carregar seu perfil. Recarregue a página para tentar novamente.</p>}
  {error&&<p className={styles.error} role="alert">{error}</p>}
  {notice&&<p className={styles.notice} role="status">{notice}</p>}
  <dialog ref={editor} className={styles.settings} aria-labelledby="account-editor-title">
   <div className={styles.menuHeader}><h2 id="account-editor-title">Editar perfil</h2><button type="button" className={styles.close} aria-label="Fechar edição do perfil" onClick={()=>editor.current?.close()}><X size={20} aria-hidden="true"/></button></div>
   {error&&<p className={styles.error} role="alert">{error}</p>}{notice&&<p className={styles.notice} role="status">{notice}</p>}
   <input ref={upload} type="file" hidden accept="image/jpeg,image/png,image/webp" disabled={!profile||busy} onChange={e=>{const file=e.target.files?.[0];e.target.value="";void photo(file);}}/>
   {photoSettings}
   <form className={styles.editGroup} onSubmit={e=>{e.preventDefault();void change({action:"save",nickname,reduceMotion:profile?.reduceMotion??false,theme:profile?.theme??"light"});}}><fieldset disabled={!profile||busy||sendingEmail}>
    <label className={styles.field}><span className={styles.fieldTitle}><UserRound size={18} aria-hidden="true"/>Nome de exibição</span><input value={nickname} maxLength={32} autoComplete="name" placeholder="Como quer ser chamado?" onChange={e=>setNickname(e.target.value)}/></label>
    <button className={styles.save} type="submit">{busy?"Salvando…":"Salvar nome"}</button>
   </fieldset></form>
   <form className={styles.editGroup} onSubmit={requestEmail}><fieldset disabled={!profile||busy||sendingEmail}>
    <label className={styles.field}>
     <span className={styles.fieldTitle}><Mail size={18} aria-hidden="true"/>Novo e-mail</span>
     <span className={styles.emailCurrent}>E-mail atual: <strong>{email}</strong></span>
     <input type="email" required maxLength={254} autoComplete="email" autoCapitalize="none" spellCheck={false} placeholder="voce@exemplo.com" value={emailDraft} onChange={e=>setEmailDraft(e.target.value)} aria-describedby="account-email-help"/>
    </label>
    <p id="account-email-help" className={styles.emailHelp}>O endereço muda depois da confirmação por e-mail.</p>
    {pendingEmail&&<p className={styles.emailHelp}>Confirmação pendente para <strong>{pendingEmail}</strong>.</p>}
    {emailNotice&&<p className={styles.emailHelp} role="status">{emailNotice}</p>}
    {emailError&&<p className={styles.emailError} role="alert">{emailError}</p>}
    <button className={styles.emailSubmit} type="submit" disabled={!emailDraft.trim()}>{sendingEmail?"Enviando…":"Enviar confirmação"}</button>
   </fieldset></form>
  </dialog>
 </section>;
}
