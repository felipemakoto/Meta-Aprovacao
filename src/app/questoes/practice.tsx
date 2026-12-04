"use client";
import { ChoiceMenu } from "@/components/choice-menu";
import StudyShell from "../study-shell";
import { useEffect,useRef,useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { subjects,publicQuestion,publicFeedback,type Filters,type PracticeQuestion,type PracticeFeedback } from "@/lib/quiz/practice-contract";
import base from "../quiz/quiz.module.css";
import styles from "./practice.module.css";
import {useDailyLimits} from "@/lib/quiz/use-daily-limits";
import {dailyLimitMessage} from "@/lib/quiz/limits-contract";
import CorrectionLoading from "../quiz/correction-loading";
import QuestionFigure, { questionPrompt } from "../quiz/question-figure";
import {devicePreferences,preferenceEvent} from "@/lib/account/settings-device";
const initial:Filters={subject:"matematica",topic:"",difficulty:"all",exam:"all"};
const sample:PracticeQuestion={id:"00000000-0000-4000-8000-000000000019",questionId:"00000000-0000-4000-8000-000000000001",expiresAt:"2030-01-01T00:00:00Z",subject:"matematica",topic:"Porcentagem",statement:"Uma mochila custa R$ 80,00. Com 15% de desconto, qual é o preço final?",options:["R$ 12,00","R$ 68,00","R$ 65,00","R$ 72,00","R$ 92,00"]};
const messages:Record<string,string>={login_required:"Entre na sua conta para continuar.",attempt_unavailable:"O prazo desta questão terminou. Aplique os filtros para começar outra.",already_answered:"Esta questão já foi respondida. Continue com uma nova questão.",rate_limited:"Muitas solicitações. Aguarde um minuto antes de tentar novamente.",daily_practice_limit:"Você usou as 10 questões de hoje. Novas questões ficam disponíveis à meia-noite de São Paulo. Você ainda pode conferir a questão aberta e revisar seu histórico."};
export default function Practice({preview=false,unavailable=false,limitReached=false,suggested}:{preview?:boolean;unavailable?:boolean;limitReached?:boolean;suggested?:Filters}){
  const [filters,setFilters]=useState<Filters>(suggested??(preview?{...initial,topic:"Porcentagem"}:initial));
  const [topics,setTopics]=useState<string[]>(preview?["Porcentagem"]:[]);
  const [topicsError,setTopicsError]=useState(false);
  const [question,setQuestion]=useState<PracticeQuestion|null>(preview?sample:null);
  const [answer,setAnswer]=useState(preview?"B":"");
  const [feedback,setFeedback]=useState<PracticeFeedback|null>(null);
  const [busy,setBusy]=useState(false);const lock=useRef(false);
  const [correcting,setCorrecting]=useState(false);
  const [message,setMessage]=useState(unavailable?"Não foi possível verificar sua conta. Recarregue a página para tentar novamente.":preview&&limitReached?messages.daily_practice_limit:"");
  const heading=useRef<HTMLHeadingElement>(null);const status=useRef<HTMLDivElement>(null);
  const [loaded,setLoaded]=useState(preview);
  const [restoring,setRestoring]=useState(!preview&&!unavailable);
  const [restoreError,setRestoreError]=useState(false);
  const [restoreRetry,setRestoreRetry]=useState(0);
  const quota=useDailyLimits(preview,unavailable);
  const preferenceApplied=useRef(!!suggested);
  const filtersForm = useRef<HTMLFormElement>(null);
  const autoStarted = useRef(false);
  useEffect(() => {
    if (!suggested || autoStarted.current || restoring || restoreError || question) return;
    autoStarted.current = true;
    filtersForm.current?.requestSubmit();
  }, [suggested, restoring, restoreError, question]);
  const [explanations,setExplanations]=useState("expanded");
  useEffect(()=>{const update=()=>{const p=devicePreferences();if(preview||!p)return;setExplanations(p.explanations);if(!preferenceApplied.current&&!question&&!loaded&&!restoring){setFilters(f=>({...f,exam:p.institution==="both"?"all":p.institution,difficulty:p.difficulty,subject:p.priorities[0]??f.subject}));preferenceApplied.current=true;}};update();window.addEventListener(preferenceEvent,update);return()=>window.removeEventListener(preferenceEvent,update);},[preview,question,loaded,restoring]);
  const pending=useRef<{requestId:string;previous:string|null}|null>(null);
  useEffect(()=>{
    if(preview||unavailable)return;
    const controller=new AbortController();let active=true;
    const timeout=setTimeout(()=>controller.abort(),15000);
    fetch("/api/practice?resume=1",{cache:"no-store",credentials:"same-origin",signal:controller.signal})
      .then(async r=>{if(!r.ok)throw Error();return r.json();})
      .then(body=>{if(!active)return;const resumed=body.question?publicQuestion(body.question):null;
        setQuestion(resumed);if(resumed)setFilters({...initial,subject:resumed.subject,topic:resumed.topic});
      }).catch(()=>{if(active)setRestoreError(true);})
      .finally(()=>{clearTimeout(timeout);if(active)setRestoring(false);});
    return()=>{active=false;clearTimeout(timeout);controller.abort();};
  },[preview,unavailable,restoreRetry]);
  useEffect(()=>{
    if(preview||unavailable)return;
    const controller=new AbortController();
    fetch(`/api/practice?subject=${encodeURIComponent(filters.subject)}`,{cache:"no-store",signal:controller.signal}).then(async r=>{if(!r.ok)throw new Error();return r.json();}).then(b=>{if(!Array.isArray(b.topics)||b.topics.some((t:unknown)=>typeof t!=="string"))throw new Error();setTopics(b.topics);setTopicsError(false);}).catch(()=>{if(!controller.signal.aborted){setTopics([]);setTopicsError(true);}});
    return()=>controller.abort();
  },[filters.subject,preview,unavailable]);
  function change(field:keyof Filters,value:string){preferenceApplied.current=true;pending.current=null;setFilters(f=>({...f,[field]:value,...(field==="subject"?{topic:""}:{})}));setQuestion(null);setFeedback(null);setAnswer("");setMessage("");setLoaded(false);if(field==="subject")setTopics([]);}
  async function run(action:"next"|"answer"){
    if(lock.current||unavailable||restoring||restoreError)return;if(action==="answer"&&(!answer||!question))return;
    lock.current=true;setBusy(true);setCorrecting(action==="answer");setMessage("");
    try{
      if(preview){
        if(action==="next"&&limitReached){setMessage(messages.daily_practice_limit);return;}
        if(action==="next"){setQuestion(filters.subject==="matematica"&&["","Porcentagem"].includes(filters.topic)&&["all","easy"].includes(filters.difficulty)?sample:null);setAnswer("");setFeedback(null);}
        else setFeedback({answer,correct:answer==="B",correctAnswer:"B",explanation:"15% de R$ 80,00 são R$ 12,00. Subtraindo o desconto: 80 − 12 = 68."});
        setLoaded(true);return;
      }
      if(action==="next"&&!pending.current)pending.current={requestId:crypto.randomUUID(),previous:question?.questionId??null};
      const body=action==="next"?{action,filters,...pending.current}:{action,id:question!.id,answer};
      const r=await fetch("/api/practice",{method:"POST",credentials:"same-origin",cache:"no-store",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
      const b=await r.json();if(!r.ok){if(b.error==="attempt_unavailable")pending.current=null;throw new Error(messages[b.error]??"Não foi possível concluir. Tente novamente.");}
      if(action==="next"){setQuestion(b.question?publicQuestion(b.question):null);pending.current=null;setAnswer("");setFeedback(null);setLoaded(true);}
      else setFeedback(publicFeedback(b.feedback));
    }catch(e){setMessage(e instanceof Error && Object.values(messages).includes(e.message)?e.message:"A conexão falhou. Tente novamente; sua resposta não será duplicada.");}
    finally{if(!preview)void quota.refresh();lock.current=false;setBusy(false);setCorrecting(false);requestAnimationFrame(()=>{if(action==="next")heading.current?.focus();else status.current?.focus();});}
  }
  return <StudyShell active="questions" preview={preview}><div className={base.page}>

    <main><h1 className={styles.title}>Questões</h1>
      <p className={styles.notice}>{preview?`${limitReached?0:10} de 10 novas questões disponíveis hoje. Renova à meia-noite de São Paulo.`:quota.limits?dailyLimitMessage(quota.limits,"practice"):quota.failed?"Não foi possível consultar seu saldo. Tente buscar uma questão para verificar a disponibilidade.":"Consultando o saldo de hoje…"}</p>
      {restoring&&<p className={styles.notice} role="status">Verificando sua questão em andamento…</p>}
      {restoreError&&<div role="status"><p className={styles.notice}>Não foi possível retomar sua questão. Tente novamente antes de iniciar outra.</p><button className={styles.apply} onClick={()=>{setRestoring(true);setRestoreError(false);setRestoreRetry(n=>n+1);}}>Tentar retomar</button></div>}
      <form ref={filtersForm} onSubmit={e=>{e.preventDefault();void run("next");}}><fieldset className={styles.filters} disabled={busy||unavailable||restoring||restoreError}>
        <div className={styles.field}><label htmlFor="subject">Matéria</label><ChoiceMenu id="subject" value={filters.subject} onValueChange={nextValue => change("subject",nextValue)}>{Object.entries(subjects).map(([v,label])=><option key={v} value={v}>{label}</option>)}</ChoiceMenu></div>
        <div className={styles.field}><label htmlFor="topic">Assunto</label><ChoiceMenu id="topic" value={filters.topic} onValueChange={nextValue => change("topic",nextValue)}><option value="">Todos</option>{filters.topic && !topics.includes(filters.topic) && <option>{filters.topic}</option>}{topics.map(t=><option key={t}>{t}</option>)}</ChoiceMenu></div>
        <details className={styles.advanced} data-disclosure-custom>
          <summary>Mais filtros{(filters.difficulty!=="all"||filters.exam!=="all")?" · ativos":""}</summary>
          <div className={styles.advancedGrid}>
            <div className={styles.field}><label htmlFor="difficulty">Dificuldade</label><ChoiceMenu id="difficulty" value={filters.difficulty} onValueChange={nextValue => change("difficulty",nextValue)}>{[["all","Todas"],["easy","Fácil"],["medium","Média"],["hard","Difícil"]].map(([v,l])=><option key={v} value={v}>{l}</option>)}</ChoiceMenu></div>
            <div className={styles.field}><label htmlFor="exam">Prova</label><ChoiceMenu id="exam" value={filters.exam} onValueChange={nextValue => change("exam",nextValue)}>{[["all","ETEC e IF"],["etec","ETEC"],["if","IF"]].map(([v,l])=><option key={v} value={v}>{l}</option>)}</ChoiceMenu></div>
          </div>
        </details>
        <button className={styles.apply} type="submit">{busy?"Aguarde…":"Buscar questão"}</button>
      </fieldset></form>
      {topicsError&&<p className={styles.notice}>Não foi possível carregar os assuntos. Você pode praticar com “Todos” ou mudar a matéria para tentar novamente.</p>}
      <div ref={feedback?undefined:status} tabIndex={-1} role="status" aria-live="polite">{message&&<p className={styles.notice}>{message}{message===messages.login_required&&<> <Link href="/login">Entrar</Link></>}</p>}</div>
      {question?<section className={styles.content}><p className={styles.metadata}>{subjects[question.subject as keyof typeof subjects]} · {question.topic}</p><h2 ref={heading} tabIndex={-1} className={`${base.question} ${styles.question}`}>{questionPrompt({id:question.questionId,statement:question.statement})}</h2>
      <QuestionFigure question={{id:question.questionId,statement:question.statement}}/>
        <form onSubmit={e=>{e.preventDefault();void run("answer");}}><fieldset className={base.options} disabled={busy||!!feedback}><legend className={base.srOnly}>Escolha uma alternativa</legend>{question.options.map((option,i)=>{const letter="ABCDE"[i];return <label className={base.option} key={letter}><input type="radio" name="answer" value={letter} required checked={answer===letter} onChange={()=>setAnswer(letter)} /><span className={base.letter}>{letter}</span><span>{option}</span></label>;})}</fieldset>
        {!feedback&&<button className={base.continue} disabled={busy||!answer}>{busy?"Conferindo…":"Conferir resposta"}<Image src="/icons/arrow-right.svg" width={23} height={23} alt="" /></button>}</form>
        {correcting&&<CorrectionLoading compact title="Conferindo sua resposta…"/>}
        {feedback&&<div ref={status} tabIndex={-1} role="status" aria-live="polite"><section className={styles.feedback}><h3>{feedback.correct?"Você acertou":"Vamos revisar"}</h3><p>Resposta correta: {feedback.correctAnswer} — {question.options["ABCDE".indexOf(feedback.correctAnswer)]}</p>{explanations==="on_demand"?<details><summary>Ver explicação</summary><p>{feedback.explanation}</p></details>:<p>{feedback.explanation}</p>}</section></div>}
        {feedback&&<button className={base.continue} disabled={busy} onClick={()=>void run("next")}>Próxima questão<Image src="/icons/arrow-right.svg" width={23} height={23} alt="" /></button>}
      </section>:loaded&&<p className={styles.notice}>Nenhuma questão encontrada. Tente outros filtros.</p>}
    </main>{preview&&<footer className={styles.footer}>Dados ilustrativos.</footer>}
  </div></StudyShell>;
}
