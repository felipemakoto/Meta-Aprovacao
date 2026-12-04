"use client";
import StudyShell from "../study-shell";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toPublicQuiz, type GuestQuiz } from "@/lib/quiz/contract";
import type { Answers } from "@/lib/quiz/result-contract";
import { requestResult, ResultRequestError } from "@/lib/quiz/result-client";
import styles from "./quiz.module.css";
import CorrectionLoading from "./correction-loading";
import {withResultTransition} from "@/lib/quiz/result-transition";
import QuestionFigure, { questionPrompt } from "./question-figure";

type Failure = "unavailable" | "network" | "expired" | "limited";
type Screen = { kind: "loading" } | { kind: "error"; reason: Failure } | { kind: "ready"; quiz: GuestQuiz };
const subjects: Record<string, string> = { matematica: "Matemática", portugues: "Português", ciencias: "Ciências", historia: "História", geografia: "Geografia" };
// Relógio consultado apenas em efeitos e ações, nunca para decidir o HTML inicial.
function hasExpired(expiresAt: string) { return Date.now() >= Date.parse(expiresAt); }

// Compartilha a criação em andamento inclusive na remontagem do Strict Mode.
let pending: Promise<GuestQuiz | null> | undefined;
function loadQuiz() {
  if (!pending) {
    pending = (async () => {
      const options = { credentials: "same-origin" as const, cache: "no-store" as const, signal: AbortSignal.timeout(15000) };
      let response = await fetch("/api/quiz/attempt", options);
      if (response.status === 401) {
        // Não substituir o cookie de uma tentativa concluída ao voltar ao quiz.
        try { await requestResult(); return null; }
        catch (error) { if (!(error instanceof ResultRequestError) || error.status !== 401) throw error; }
        response = await fetch("/api/quiz/attempt", { ...options, method: "POST" });
      }
      const body = await response.json();
      if (!response.ok) throw new Error(body.error === "quiz_not_ready" ? "unavailable" : body.error === "rate_limited" ? "limited" : "network");
      return toPublicQuiz(body);
    })().finally(() => { pending = undefined; });
  }
  return pending;
}

export default function Quiz({ preview, signedIn = false }: { preview?: GuestQuiz; signedIn?: boolean }) {
  const router = useRouter();
  const [screen, setScreen] = useState<Screen>(preview ? { kind: "ready", quiz: preview } : { kind: "loading" });
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (preview) return;
    let active = true;
    loadQuiz().then(
      (quiz) => { if (active) { if (quiz) setScreen({ kind: "ready", quiz }); else router.replace("/quiz/result"); } },
      (error) => { if (active) setScreen({ kind: "error", reason: error.message === "unavailable" ? "unavailable" : error.message === "limited" ? "limited" : "network" }); },
    );
    return () => { active = false; };
  }, [preview, retry, router]);
  function restart() { if (preview) { window.location.reload(); return; } setScreen({ kind: "loading" }); setRetry((value) => value + 1); }
  return (
    <StudyShell active="questions" preview={!!preview} focus homeHref={signedIn ? "/dashboard" : "/"} exit={
      signedIn ? <Link href="/dashboard">Estudos</Link> : <Link href="/login">Entrar</Link>
    }><div className={styles.page}>

      <main>
        {screen.kind === "loading" && <section className={styles.message} aria-busy="true" role="status"><h1>Preparando seu teste…</h1><p>Buscando as questões da sua tentativa.</p></section>}
        {screen.kind === "error" && (
          <section className={styles.message} role="status">
            <h1>{screen.reason === "expired" ? "O tempo desta tentativa terminou." : screen.reason === "unavailable" ? "O teste está em preparação." : screen.reason === "limited" ? "Vamos fazer uma pausa." : "Não foi possível carregar o teste."}</h1>
            <p>{screen.reason === "expired" ? "Inicie outra tentativa para continuar." : screen.reason === "unavailable" ? "As questões ainda estão em revisão. Volte em breve." : screen.reason === "limited" ? "Muitos testes foram iniciados nesta rede. Aguarde dez minutos antes de tentar novamente." : "Confira sua conexão e tente novamente."}</p>
            {screen.reason !== "unavailable" && <button className={styles.continue} onClick={restart}>{screen.reason === "expired" ? "Iniciar outra tentativa" : "Tentar novamente"}</button>}
            <Link className={styles.returnLink} href={signedIn ? "/dashboard" : "/"}>{signedIn ? "Voltar para Estudos" : "Voltar ao início"}</Link>
          </section>
        )}
        {screen.kind === "ready" && <><p className={`${styles.stepLabel} ${styles.quizLabel}`}>Aquecimento · 10 questões</p><QuizSession key={screen.quiz.id} quiz={screen.quiz} preview={!!preview} signedIn={signedIn} onExpire={() => setScreen({ kind: "error", reason: "expired" })} /></>}
      </main>
      {preview && <p className={styles.previewNotice}>Prévia local de interface. Sem envio de respostas.</p>}
      <noscript><p className={styles.message}>Ative o JavaScript para responder ao quiz.</p></noscript>
    </div></StudyShell>
  );
}

export function QuizSession({ quiz, preview, onExpire, onFinish, simulation = false, signedIn = false }: { quiz: GuestQuiz; preview: boolean; onExpire: () => void; onFinish?: (answers:Answers)=>Promise<()=>void>; simulation?:boolean; signedIn?:boolean }) {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [choices, setChoices] = useState<Record<string, string>>({});
  const [confirm, setConfirm] = useState(false);
  const [submission, setSubmission] = useState<"idle" | "sending" | "complete" | "failed">("idle");
  const sending = useRef(false);
  const mounted=useRef(true);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
  const submittedAnswers = useRef<Answers | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const question = quiz.questions[index];
  const selected = choices[question.id];
  useEffect(() => {
    if (!simulation || preview) return;
    try {
      const draft = JSON.parse(sessionStorage.getItem("simulation-" + quiz.id) ?? "{}");
      const safe:Record<string,string> = {};
      for (const q of quiz.questions) if (typeof draft[q.id] === "string" && /^[A-E]$/.test(draft[q.id])) safe[q.id] = draft[q.id];
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Restaurar rascunho local após hidratação, sem incluir dados de sessão no HTML.
      setChoices(safe);
    } catch {}
  }, [simulation, preview, quiz]);
  function choose(answer:string) {
    const next = {...choices,[question.id]:answer}; setChoices(next);
    if(simulation&&!preview)try{sessionStorage.setItem("simulation-"+quiz.id,JSON.stringify(next));}catch{}
  }
  useEffect(() => {
    if(simulation)return;
    const timer = setTimeout(onExpire, Math.max(0, Date.parse(quiz.expiresAt) - Date.now()));
    return () => clearTimeout(timer);
  }, [quiz.expiresAt, onExpire, simulation]);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, [index, submission, confirm]);
  function stillActive() { if (!simulation && hasExpired(quiz.expiresAt)) { onExpire(); return false; } return true; }
  async function submit() {
    if (sending.current || !stillActive()) return;
    if (!submittedAnswers.current) {
      if (quiz.questions.some(q => !choices[q.id])) return;
      submittedAnswers.current = quiz.questions.map(q => ({ questionId: q.id, answer: choices[q.id] }));
    }
    sending.current = true;
    setSubmission("sending");
    window.scrollTo({top:0,behavior:"instant"});
    try {
      // Keep rendering here until both the provider and the visual transition finish.
      const showResult=await withResultTransition(async()=>{
        if(preview&&!onFinish){
          const answers=submittedAnswers.current!.map(({answer})=>answer).join("");
          return ()=>router.push(`/quiz/result/preview?ilustrado=1&respostas=${encodeURIComponent(answers)}`);
        }
        if(onFinish){const commit=await onFinish(submittedAnswers.current!);return ()=>{commit();if(!preview)try{sessionStorage.removeItem("simulation-"+quiz.id);}catch{}};}
        await requestResult(submittedAnswers.current!);
        return ()=>router.replace("/quiz/result");
      });
      if(!mounted.current)return;
      setSubmission("complete");
      // Let the filled bar paint before replacing it with the result.
      await new Promise<void>(resolve=>setTimeout(resolve,120));
      if(mounted.current)showResult();
    } catch (error) {
      if(!mounted.current)return;
      if (error instanceof ResultRequestError && error.status === 401) onExpire();
      else if (error instanceof ResultRequestError && error.status === 409) router.replace("/quiz/result");
      else setSubmission("failed");
    } finally { sending.current = false; }
  }
  function next() {
    if (!selected || !stillActive()) return;
    if (index === quiz.questions.length - 1) { if(simulation)setConfirm(true);else void submit(); } else setIndex(index + 1);
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  if (submission === "sending"||submission==="complete") return <CorrectionLoading headingRef={heading} timed complete={submission==="complete"}/>;
  if (submission === "failed") return (
    <section className={styles.message} role="status">
      <h1 ref={heading} tabIndex={-1}>Não foi possível carregar o resultado.</h1>
      <p>Suas respostas foram mantidas. Tente novamente.</p>
      <button className={styles.continue} onClick={() => void submit()}>Tentar novamente</button>
      <Link className={styles.returnLink} href={simulation ? "/simulados" : signedIn ? "/dashboard" : "/"}>{simulation ? "Voltar aos simulados" : signedIn ? "Voltar para Estudos" : "Voltar ao início"}</Link>
    </section>
  );
  if(confirm)return <section className={styles.message}>
    <p className={styles.stepLabel}>Tudo respondido</p><h1 ref={heading} tabIndex={-1}>Pronto para corrigir?</h1>
    <p>Toque em uma questão se quiser mudar sua resposta.</p>
    <div className={styles.reviewChoices}>{quiz.questions.map((q,i)=><button className={styles.back} key={q.id} onClick={()=>{setIndex(i);setConfirm(false);}} aria-label={`Questão ${i+1}, alternativa ${choices[q.id]??"não respondida"}`}>{i+1}: {choices[q.id]??"—"}</button>)}</div>
    <button className={styles.continue} disabled={quiz.questions.some(q=>!choices[q.id])} onClick={()=>void submit()}>Finalizar e ver resultado<Image src="/icons/arrow-right.svg" width={23} height={23} alt=""/></button>
  </section>;
  return (
    <>
      <div className={styles.progressHeading}><span aria-live="polite">Questão {index + 1} de {quiz.questions.length}</span><span>{subjects[question.subject] ?? question.subject}</span></div>
      <progress className={styles.progress} value={index + 1} max={quiz.questions.length} aria-label={`Posição no teste: questão ${index + 1} de ${quiz.questions.length}`} />
      <h1 className={styles.question} id="question-title" ref={heading} tabIndex={-1}>{questionPrompt(question)}</h1>
      <QuestionFigure question={question}/>
      <fieldset className={styles.options} aria-labelledby="question-title">
        <legend className={styles.srOnly}>Escolha uma alternativa</legend>
        {question.options.map((option, position) => {
          const letter = "ABCDE"[position];
          return (
            <label className={styles.option} key={`${question.id}-${letter}`}>
              <input type="radio" name={question.id} value={letter} checked={selected === letter} onChange={() => { if (stillActive()) choose(letter); }} />
              <span className={styles.letter} aria-hidden="true">{letter}</span><span className={styles.srOnly}>Alternativa {letter}: </span><span>{option}</span>
            </label>
          );
        })}
      </fieldset>
      <div className={styles.questionActions}>
      {index > 0 && <button className={styles.previousQuestion} type="button" aria-label="Voltar à questão anterior" title="Questão anterior" onClick={() => { if (stillActive()) setIndex(index - 1); }}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d="M19 12H5m7-7-7 7 7 7"/></svg></button>}
      <button className={styles.continue} disabled={!selected} onClick={next}>{index === quiz.questions.length - 1 ? simulation ? "Conferir respostas" : "Finalizar teste" : "Continuar"} <Image src="/icons/arrow-right.svg" width={23} height={23} alt="" /></button>
      </div>
    </>
  );
}
