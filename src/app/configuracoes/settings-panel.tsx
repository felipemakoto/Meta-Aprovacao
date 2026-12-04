"use client";
import { ChoiceMenu } from "@/components/choice-menu";
import {useEffect,useRef,useState} from "react";
import Link from "next/link";
import { ChevronRight, Trash2 } from "lucide-react";
import PremiumSettingsGroup from "./premium-settings-group";
import ApplicationPanel from "../pwa/application-panel";
import {usePwa} from "../pwa/provider";
import {AnalyticsPreferences} from "../analytics";
import AccountProfilePanel from "../login/account-profile";
import SubscriptionPanel from "./subscription-panel";
import {preferenceDefaults,parsePreferences,type Preferences} from "@/lib/account/settings-contract";
import {applyPreferences,clearPreferences} from "@/lib/account/settings-device";
import {parseAccountProfile,type AccountPlan,type AccountProfile} from "@/lib/account/contract";
import {applyThemePreference,type Theme} from "@/lib/account/theme";
import {applyMotionPreference} from "@/lib/account/preferences";
import {subjects} from "@/lib/quiz/practice-contract";
import styles from "./settings.module.css";
import StudyEmailReminder from "../study-email-reminder";
import StudyPushReminder from "../study-push-reminder";
const sections={goals:'Objetivos e estudos',learning:'Aprendizado',questions:'Questões e simulados',progress:'Progresso',appearance:'Aparência e acessibilidade',notifications:'Notificações',plan:'Plano e assinatura',privacy:'Privacidade e segurança',app:'Aplicativo',help:'Ajuda e suporte',about:'Sobre e informações legais'};
type Section=keyof typeof sections;
const sectionDescriptions:Record<Section,string>={
  goals:'Meta diária, curso e data da prova',
  learning:'Dificuldade e explicações',
  questions:'Simulados personalizados',
  progress:'Destaque do seu painel',
  appearance:'Tema, tamanho do texto e contraste',
  notifications:'Lembretes e horário de silêncio',
  plan:'Assinatura, benefícios e cobrança',
  privacy:'Senha, sessões e dados',
  app:'Versão instalada e atualizações',
  help:'Dúvidas frequentes e suporte',
  about:'Suporte, termos, privacidade e cookies',
};
function SectionIcon({name}:{name:Section}){
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {name==='goals'&&<><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/></>}
    {name==='learning'&&<><path d="M12 5C8 3 5 3 2 4v16c4-1 7-1 10 1 3-2 6-2 10-1V4c-3-1-6-1-10 1ZM12 5v16"/></>}
    {name==='questions'&&<><circle cx="12" cy="14" r="8"/><path d="M9 2h6m-3 0v4m6 0 2-2m-8 6v5l3 2"/></>}
    {name==='progress'&&<path d="M4 20V4m0 16h17M8 16v-5m5 5V7m5 9V3"/>}
    {name==='appearance'&&<><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41"/></>}
    {name==='notifications'&&<><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></>}
    {name==='plan'&&<path d="m12 3 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z"/>}
    {name==='privacy'&&<><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/></>}
    {name==='app'&&<><rect x="6" y="2" width="12" height="20" rx="2"/><path d="M12 18h.01"/></>}
    {name==='help'&&<><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3m.08 4h.01"/></>}
    {name==='about'&&<><circle cx="12" cy="12" r="10"/><path d="M12 16v-4m0-4h.01"/></>}
  </svg>;
}
const failures:Record<string,string>={premium_required:'Esta opção exige Premium ativo. Suas preferências foram preservadas.',export_limit_requires_support:'O volume excede a exportação imediata. Solicite a cópia completa ao suporte.',subscription_review_required:'Há registros de pagamento nesta conta. A exclusão depende da conferência de cobranças, cancelamento e retenções pelo suporte. Sua conta não foi excluída.',reauthentication_required:'Confirme sua senha. Se usa Google, saia e entre novamente pelo Google e repita em até cinco minutos.',deletion_unavailable:'Não foi possível excluir com segurança. Seus dados foram preservados; procure o suporte.',rate_limited:'Muitas alterações. Aguarde alguns minutos.',login_required:'Sua sessão terminou. Entre novamente.'};
export default function SettingsPanel({email,pendingEmail,emailStatus,google,plan,until,emailReminder,pushKey,previewProfile}:{email:string;pendingEmail?:string;emailStatus?:string;google:boolean;plan:AccountPlan;until:string|null;emailReminder?:{enabled:boolean;available:boolean}|null;pushKey?:string;previewProfile?:AccountProfile}){
 const {standalone,isAdmin}=usePwa();
 const preview=!!previewProfile;
 const [section,setSection]=useState<Section|null>(null),[p,setP]=useState<Preferences>(preferenceDefaults),[ready,setReady]=useState(preview),[dirty,setDirty]=useState(false),[busy,setBusy]=useState(false),[status,setStatus]=useState(''),[error,setError]=useState(''),[theme,setTheme]=useState<Theme>('light'),[reduce,setReduce]=useState(false),[sessions,setSessions]=useState<{createdAt:string;expiresAt:string|null}[]>([]);
 const [profile,setProfile]=useState<AccountProfile|null>(previewProfile??null);
 const [profileLoading,setProfileLoading]=useState(!preview),[profileError,setProfileError]=useState(false);
 const visibleSections=(Object.entries(sections) as [Section,string][]).filter(([k])=>k!=='about'||standalone===true);
 const deleting=useRef<HTMLDialogElement>(null),lock=useRef(false),savedPreferences=useRef<Preferences>(preferenceDefaults);
 useEffect(()=>{
  if(preview)return;
  const controller=new AbortController();
  const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(12000)]);
  fetch('/api/account/settings',{cache:'no-store',signal}).then(async response=>{
   if(!response.ok)throw Error();
   const settings=await response.json();
   if(controller.signal.aborted)return;
   const preferences=parsePreferences(settings.preferences);
   setP(preferences);savedPreferences.current=preferences;applyPreferences(preferences);setSessions(settings.security.sessions);setReady(true);
  }).catch(()=>{if(!controller.signal.aborted)setError('Não foi possível carregar as configurações. Recarregue antes de editar.');});
  fetch('/api/account/profile',{cache:'no-store',signal}).then(async response=>{
   if(!response.ok)throw Error();
   const account=parseAccountProfile(await response.json());
   if(controller.signal.aborted)return;
   setProfile(account);setTheme(account.theme);setReduce(account.reduceMotion);applyThemePreference(account.theme);applyMotionPreference(account.reduceMotion);
  }).catch(()=>{if(!controller.signal.aborted)setProfileError(true);}).finally(()=>{if(!controller.signal.aborted)setProfileLoading(false);});
  return()=>controller.abort();
 },[preview]);
 useEffect(()=>{if(!dirty)return;const warning=(e:BeforeUnloadEvent)=>e.preventDefault();window.addEventListener('beforeunload',warning);return()=>window.removeEventListener('beforeunload',warning);},[dirty]);
 function update<K extends keyof Preferences>(key:K,value:Preferences[K]){setP(v=>({...v,[key]:value}));setDirty(true);setStatus('');}
 async function request(body:unknown){if(preview)throw Error('Esta ação está indisponível na prévia.');const r=await fetch('/api/account/settings',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(30000)});const data=await r.json();if(!r.ok)throw Error(failures[data.error]??'Não foi possível concluir. Nenhum sucesso foi confirmado.');return data;}
 async function action(task:()=>Promise<void>){if(lock.current)return;lock.current=true;setBusy(true);setError('');setStatus('');try{await task();}catch(e){setError(e instanceof Error?(e.message==='invalid_input'?'Confira os valores e selecione ao menos um dia disponível.':e.message):'Falha ao salvar.');}finally{lock.current=false;setBusy(false);}}
 async function save(value=p){await action(async()=>{const data=await request({action:'save',preferences:parsePreferences(value)});const saved=parsePreferences(data.preferences);setP(saved);savedPreferences.current=saved;applyPreferences(saved);setDirty(false);setStatus('Preferências salvas.');});}
 async function saveOption<K extends keyof Preferences>(key:K,value:Preferences[K]){if(lock.current)return;const pendingDraft={...p,[key]:value};setP(pendingDraft);setDirty(true);await action(async()=>{const data=await request({action:'save',preferences:parsePreferences({...savedPreferences.current,[key]:value})});const saved=parsePreferences(data.preferences),draft={...pendingDraft,[key]:saved[key]};savedPreferences.current=saved;setP(draft);setDirty(JSON.stringify(draft)!==JSON.stringify(saved));applyPreferences(saved);setStatus('Preferência salva.');});}
 async function appearance(nextTheme:Theme,nextReduce:boolean){if(!profile)return;await action(async()=>{const data=await request({action:'appearance',theme:nextTheme,reduceMotion:nextReduce});const saved=parseAccountProfile(data.profile);setProfile(saved);setTheme(saved.theme);setReduce(saved.reduceMotion);applyThemePreference(saved.theme);applyMotionPreference(saved.reduceMotion);setStatus('Aparência salva.');});}
 async function logout(){if(preview)return;if(dirty&&!window.confirm('Há preferências não salvas. Sair mesmo assim?'))return;await action(async()=>{const r=await fetch('/api/auth/logout',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(20000)});if(!r.ok||(await r.json()).status!=='signed_out')throw Error('Não foi possível sair.');clearPreferences();window.location.replace('/');});}
 useEffect(()=>{const id=requestAnimationFrame(()=>{const value=new URLSearchParams(location.search).get('secao');if(value==='app'||value==='goals'||value==='notifications'||value==='plan'){setSection(value);}});return()=>cancelAnimationFrame(id);},[]);
 const select=(label:string,key:keyof Preferences,options:Record<string,string>,auto=false)=><label>{label}<ChoiceMenu value={String(p[key])} disabled={!ready||busy} onValueChange={nextValue => auto?void saveOption(key,nextValue as never):update(key,nextValue as never)}>{Object.entries(options).map(([v,t])=><option key={v} value={v}>{t}</option>)}</ChoiceMenu></label>;
 const number=(label:string,key:'dailyGoal'|'minutes'|'customCount'|'customMinutes',min:number,max:number)=><label>{label}<input type="number" min={min} max={max} value={p[key]} disabled={!ready||busy} onChange={e=>update(key,Number(e.target.value))}/></label>;
 const saveButton=<button className={styles.primary} type="button" disabled={!ready||busy||!dirty} onClick={()=>void save()}>{busy?'Salvando…':'Salvar preferências'}</button>;
 return <div className={styles.page} data-settings-dirty={dirty} data-settings-view={section?'detail':'list'} onClickCapture={e=>{if(dirty&&e.target instanceof Element&&e.target.closest('a')&&!window.confirm('Há preferências não salvas. Sair mesmo assim?'))e.preventDefault();}}><header className={styles.heading}><h1>Configurações</h1><Link href={preview?"/dashboard/preview":"/dashboard"}>Estudos</Link></header>
 {!section&&<>
  {emailStatus==="atualizado"&&<p role="status">E-mail confirmado. Confira o endereço no seu perfil.</p>}
  {emailStatus==="pendente"&&pendingEmail&&<p role="status">Uma confirmação concluída. Abra também o link enviado ao outro endereço.</p>}
  {emailStatus==="link-invalido"&&<p role="status">O link não pôde ser validado neste navegador. Confira o e-mail atual no perfil ou solicite uma nova troca.</p>}
  <AccountProfilePanel email={email} pendingEmail={pendingEmail} profile={profile} onProfileChange={setProfile} loading={profileLoading} profileError={profileError} disabled={busy} preview={preview}/>
 </>}
 <nav className={styles.mobileList} aria-label="Menu de configurações">{visibleSections.map(([key,v])=><button key={key} type="button" className={`${styles.mobileItem} ${styles.sectionItem}`} onClick={()=>{setSection(key);setError('');setStatus('');}}><span className={styles.mobileItemIcon}><SectionIcon name={key}/></span><span className={styles.mobileItemText}><strong>{v}</strong><span>{sectionDescriptions[key]}</span></span><ChevronRight className={styles.sectionChevron} size={18} aria-hidden="true"/></button>)}</nav>
 <div className={styles.layout}><nav className={styles.nav} aria-label="Seções das configurações">
  {visibleSections.map(([key,label])=><button key={key} type="button" className={styles.sectionItem} aria-current={section===key?'page':undefined} onClick={()=>{setSection(key);setError('');setStatus('');}}>
   <SectionIcon name={key}/><span>{label}</span><ChevronRight className={styles.sectionChevron} size={18} aria-hidden="true"/>
  </button>)}
 </nav>
 {section&&<section className={styles.panel} aria-label={sections[section]}><button type="button" className={styles.mobileBack} onClick={()=>{setSection(null);setError('');setStatus('');}}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>Configurações</button><h2>{sections[section]}</h2>{error&&<p role="alert" className={styles.error}>{error}</p>}{status&&<p role="status">{status}</p>}{!ready&&<p role="status">Carregando preferências…</p>}
 {section==='goals'&&<div className={styles.fields}>{select('Preparação','institution',{both:'ETEC e IF',etec:'ETEC',if:'Instituto Federal'})}<label>Curso desejado<input maxLength={100} value={p.course} disabled={!ready||busy} onChange={e=>update('course',e.target.value)}/></label><label>Instituição desejada<input maxLength={100} value={p.school} disabled={!ready||busy} onChange={e=>update('school',e.target.value)}/></label><label>Data da prova<input type="date" value={p.examDate} disabled={!ready||busy} onChange={e=>update('examDate',e.target.value)}/></label>{number('Meta diária de questões','dailyGoal',1,100)}{number('Disponibilidade por dia (minutos)','minutes',5,240)}<fieldset disabled={!ready||busy}><legend>Dias disponíveis</legend><div className={styles.checks}>{['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'].map((d,i)=><label key={d}><input type="checkbox" checked={p.weekdays.includes(i)} onChange={e=>update('weekdays',e.target.checked?[...p.weekdays,i]:p.weekdays.filter(n=>n!==i))}/>{d}</label>)}</div></fieldset><fieldset disabled={!ready||busy}><legend>Matérias prioritárias</legend><div className={styles.checks}>{Object.entries(subjects).map(([key,label])=><label key={key}><input type="checkbox" checked={p.priorities.includes(key)} onChange={e=>update('priorities',e.target.checked?[...p.priorities,key]:p.priorities.filter(s=>s!==key))}/>{label}</label>)}</div></fieldset>{saveButton}</div>}
 {section==='learning'&&<div className={styles.fields}>{select('Dificuldade padrão ao praticar','difficulty',{all:'Todas',easy:'Fácil',medium:'Média',hard:'Difícil'})}{select('Explicações das questões','explanations',{expanded:'Mostrar após corrigir',on_demand:'Mostrar quando eu pedir'})}{saveButton}</div>}
 {section==='questions'&&<div className={styles.fields}><PremiumSettingsGroup plan={plan} label="Configurações de simulados personalizados">{number('Questões no simulado personalizado','customCount',5,100)}{number('Duração personalizada (minutos)','customMinutes',10,240)}{saveButton}</PremiumSettingsGroup></div>}
 {section==='progress'&&<div className={styles.fields}>{select('Destaque do painel','dashboard',{overview:'Atividade e resultados',goals:'Meta e data da prova'})}{saveButton}</div>}
 {section==='notifications'&&<>{emailReminder&&<StudyEmailReminder {...emailReminder} settings preview={preview}/>}<StudyPushReminder publicKey={pushKey} preview={preview}/></>}
 {section==='appearance'&&<div className={styles.fields}><label>Tema<ChoiceMenu disabled={!ready||busy||!profile} value={theme} onValueChange={nextValue => void appearance(nextValue as Theme,reduce)}><option value="light">Claro</option><option value="dark">Escuro</option><option value="system">Automático</option></ChoiceMenu></label><label className={styles.inline}><input type="checkbox" disabled={!ready||busy||!profile} checked={reduce} onChange={e=>void appearance(theme,e.target.checked)}/>Reduzir animações</label>{select('Texto de leitura','fontSize',{normal:'Padrão',large:'Ampliado'},true)}{select('Contraste','contrast',{normal:'Padrão',high:'Alto contraste'},true)}{select('Espaçamento das listas','density',{comfortable:'Confortável',compact:'Compacto'},true)}{saveButton}</div>}
 {section==='notifications'&&<div className={styles.fields}><label className={styles.inline}><input type="checkbox" checked={p.notifyStudy} disabled={!ready||busy} onChange={e=>void saveOption('notifyStudy',e.target.checked)}/>Avisos de estudo e simulados (site aberto)</label><PremiumSettingsGroup plan={plan} label="Avisos de revisões e flashcards Premium"><label className={styles.inline}><input type="checkbox" checked={p.notifyReview} disabled={!ready||busy} onChange={e=>void saveOption('notifyReview',e.target.checked)}/>Avisos de revisões e flashcards (site aberto)</label></PremiumSettingsGroup><label>Início do silêncio (Brasília)<input type="time" value={p.quietStart} disabled={!ready||busy} onChange={e=>update('quietStart',e.target.value)}/></label><label>Fim do silêncio (Brasília)<input type="time" value={p.quietEnd} disabled={!ready||busy} onChange={e=>update('quietEnd',e.target.value)}/></label>{saveButton}<button type="button" className={styles.secondary} onClick={()=>void action(async()=>{if(!('Notification' in window))throw Error('Este navegador não oferece avisos. Use o calendário exportado.');const permission=await Notification.requestPermission();setStatus(permission==='granted'?'Avisos permitidos neste navegador.':'Avisos não autorizados; nenhum envio foi ativado.');})}>Permitir avisos neste navegador</button></div>}
 {section==='plan'&&<SubscriptionPanel plan={plan} until={until} preview={preview}/> }
 {section==='privacy'&&<div className={styles.fields}><Link className={styles.passwordButton} href="/recuperar-senha">Redefinir senha</Link><Link href="/privacidade">Política de privacidade</Link><h3>Sessões</h3><p>{sessions.length} sessão(ões) registrada(s).</p><ul>{sessions.map((s,i)=><li key={i}>Iniciada em {new Date(s.createdAt).toLocaleString('pt-BR')}</li>)}</ul><button type="button" disabled={!ready||busy} className={styles.secondary} onClick={()=>void action(async()=>{await request({action:'revoke_others'});setStatus('Outras sessões encerradas. Tokens ativos podem durar até a expiração.');})}>Encerrar outras sessões</button><button type="button" disabled={busy||preview} className={styles.secondary} onClick={()=>void logout()}>Sair da conta</button><button type="button" disabled={!ready||busy} className={styles.secondary} onClick={()=>void action(async()=>{const data=await request({action:'export'});const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='meta-aprovacao-dados.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);setStatus('Arquivo gerado. O campo truncated indica exportação parcial.');})}>Exportar meus dados</button><section className={styles.danger} aria-labelledby="account-deletion-heading">
  <div className={styles.dangerCopy}>
   <span className={styles.dangerIcon}><Trash2 size={19} aria-hidden="true"/></span>
   <div><h3 id="account-deletion-heading">Excluir conta</h3><p>Seu perfil, sua foto e seu histórico de estudos serão removidos permanentemente.</p></div>
  </div>
  <div className={styles.dangerActions}>
   <p>Se você já fez um pagamento, fale com o <Link href="/suporte">suporte</Link>.</p>
   <button type="button" disabled={!ready||busy} onClick={()=>deleting.current?.showModal()}>Excluir minha conta</button>
  </div>
 </section></div>}
 {section==='app'&&<><ApplicationPanel/>{standalone===true&&isAdmin&&<Link href="/admin">Acessar Painel Administrativo</Link>}</>}
 {section==='help'&&<div className={styles.fields}><details><summary>Como editar meu perfil?</summary><p>Use Editar perfil no topo de Configurações para alterar o nome ou a foto.</p></details><details><summary>Como revisar no Gratuito?</summary><p>Escolha um resultado no histórico.</p><Link href="/historico">Abrir histórico</Link></details><details><summary>Meus dados somem quando o Premium vence?</summary><p>Seus dados ficam salvos. As ferramentas Premium exigem acesso ativo.</p></details><details><summary>Como gerenciar cobranças?</summary><p>Acesse a Cakto com o e-mail da compra. Cancelar não gera reembolso.</p><a href="https://assinatura.cakto.com.br/" target="_blank" rel="noopener noreferrer">Abrir portal Cakto</a></details><Link href="/suporte">Falar com suporte, sugerir melhoria ou informar erro</Link><Link href="/termos">Termos de uso</Link><Link href="/privacidade">Política de privacidade</Link><Link href="/premium">Dúvidas sobre assinatura</Link></div>}
 {section==='about'&&standalone===true&&<div className={styles.fields}><p>Meta Aprovação · Preparação independente para ETEC e IFSP.</p><Link href="/suporte">Falar com o suporte</Link><Link href="/termos">Termos de uso</Link><Link href="/privacidade">Privacidade</Link><div><AnalyticsPreferences/></div></div>}
 </section>}</div>
 <dialog ref={deleting} className={styles.modal} aria-labelledby="delete-title"><h2 id="delete-title">Excluir sua conta?</h2><p>Exclusão permanente de perfil, foto e histórico. Registros de pagamento bloqueiam esta ação; excluir não cancela assinaturas.</p><p>{google?'Entre novamente pelo Google e confirme em até cinco minutos.':'Confirme sua senha atual.'}</p><form onSubmit={e=>{e.preventDefault();const form=new FormData(e.currentTarget);void action(async()=>{await request({action:'delete',confirmation:String(form.get('confirmation')??''),password:String(form.get('password')??'')});clearPreferences();try{sessionStorage.setItem('meta:account-deleted','true');}catch{}location.replace('/login');});}}><label>Digite EXCLUIR<input name="confirmation" required pattern="EXCLUIR" autoComplete="off"/></label>{!google&&<label>Senha atual<input name="password" type="password" required autoComplete="current-password" maxLength={1024}/></label>}{error&&<p role="alert" className={styles.error}>{error}</p>}<div className={styles.actions}><button type="button" disabled={busy} onClick={()=>deleting.current?.close()}>Voltar</button><button className={styles.deleteButton} disabled={busy} type="submit">{busy?'Verificando…':'Excluir definitivamente'}</button></div></form></dialog>
 </div>;
}
