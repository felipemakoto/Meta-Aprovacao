"use client";
import type { ReactNode } from "react";
import StudyShell from "../../study-shell";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { QuizResult } from "@/lib/quiz/result-contract";
import { requestResult, ResultRequestError } from "@/lib/quiz/result-client";
import base from "../quiz.module.css";
import styles from "./result.module.css";
import IntroResult from "./intro-result";
import CorrectionLoading from "../correction-loading";
import QuestionFigure, { questionPrompt } from "../question-figure";

const subjects: Record<string,string> = { matematica: "Matemática", portugues: "Português", ciencias: "Ciências", historia: "História", geografia: "Geografia" };
type Screen = { kind: "loading" } | { kind: "ready"; result: QuizResult } | { kind: "error"; expired: boolean; login: boolean };
export default function Result({ preview, initialResult, saved = false, initialReview, intro=false, continueHref, beforeContent, afterSummary, emailReminder }: { preview?: QuizResult; initialResult?: QuizResult; saved?: boolean; initialReview?: "errors" | "all"; intro?:boolean; continueHref?:string; beforeContent?:ReactNode; afterSummary?:ReactNode; emailReminder?: { enabled: boolean; available: boolean } | null }) {
  const router = useRouter();
  const [screen, setScreen] = useState<Screen>(preview || initialResult ? { kind: "ready", result: (preview ?? initialResult)! } : { kind: "loading" });
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (preview || initialResult) return;
    let active = true;
    const load = async () => {
      if (!saved && continueHref === "/cadastro/confirmado") {
        const claim = await fetch("/api/quiz/saved", { method: "POST", cache: "no-store", signal: AbortSignal.timeout(10000) }).catch(() => null);
        if (claim?.ok) {
          if (active) router.replace("/quiz/result/saved?inicio=1");
          return null;
        }
      }
      return requestResult(undefined, saved);
    };
    load().then(result => { if (active && result) setScreen({ kind: "ready", result }); },
      error => { if (active) setScreen({ kind: "error", expired: error instanceof ResultRequestError && [401,404].includes(error.status), login: saved && error instanceof ResultRequestError && error.status === 401 }); });
    return () => { active = false; };
  }, [preview, initialResult, retry, saved, continueHref, router]);
  const dashboardHref = preview ? "/dashboard/preview" : "/dashboard";
  const studyResult = saved || !!(preview && initialReview) || continueHref === "/cadastro/confirmado";
  const homeHref = studyResult ? dashboardHref : "/";
  return <StudyShell active="history" preview={!!preview} focus={!saved} hideAccount={intro} homeHref={homeHref} exit={<Link href={homeHref}>{studyResult ? "Estudos" : "Início"}</Link>}><div className={base.page}>

    <main>{beforeContent}
      {screen.kind === "loading" && <CorrectionLoading title="Carregando seu resultado…" timed complete />}
      {screen.kind === "error" && <section className={base.message} role="status">
        <h1>{screen.login ? "Entre para ver seu resultado" : screen.expired ? "Resultado indisponível." : "Não foi possível carregar o resultado."}</h1>
        <p>{screen.login ? "Use a conta em que você salvou o teste." : screen.expired ? saved ? "Ainda não há um resultado salvo nesta conta." : "Esta tentativa não foi finalizada, já foi salva na conta ou o prazo de acesso terminou." : "Confira sua conexão e tente novamente. Suas respostas não serão reenviadas."}</p>
        {!screen.expired && <button className={base.continue} onClick={() => { setScreen({ kind: "loading" }); setRetry(n => n + 1); }}>Tentar novamente</button>}
        <Link className={base.returnLink} href={homeHref}>{studyResult ? "Voltar para Estudos" : "Voltar ao início"}</Link>
        <Link className={base.returnLink} href="/login">Entrar na conta</Link>
      </section>}
      {screen.kind === "ready" && (intro && !initialReview ? <IntroResult result={screen.result} continueHref={continueHref} preview={!!preview} emailReminder={emailReminder} /> : <ResultContent key={`${screen.result.id}-${initialReview ?? "summary"}`} result={screen.result} preview={!!preview} saved={saved} initialReview={initialReview} studyHref={studyResult ? dashboardHref : undefined} afterSummary={afterSummary} />)}
    </main>
    {preview && <p className={styles.preview}>Exemplo de resultado. Dados ilustrativos.</p>}
  </div></StudyShell>;
}

function ResultContent({ result, preview, saved, initialReview, studyHref, afterSummary }: { result: QuizResult; preview: boolean; saved: boolean; initialReview?: "errors" | "all"; studyHref?: string; afterSummary?: ReactNode }) {
  const [review, setReview] = useState<{ mode: "errors" | "all"; index: number } | null>(initialReview ? { mode: initialReview === "errors" && result.score < result.total ? "errors" : "all", index: 0 } : null);
  const heading = useRef<HTMLHeadingElement>(null);
  const errors = result.questions.filter(q => !q.correct);
  const items = review?.mode === "errors" ? errors : result.questions;
  const question = review ? items[review.index] : null;
  useEffect(() => { heading.current?.focus({ preventScroll: true }); window.scrollTo({ top: 0, behavior: "instant" }); }, [review]);
  const score = <><strong>{result.score} {result.score === 1 ? "acerto" : "acertos"}</strong> em {result.total} questões</>;
  if (review && question) return <section className={styles.review}>
    <p className={styles.reviewScore}>{result.score} de {result.total} acertos</p>
    <h1 className={styles.reviewTitle} ref={heading} tabIndex={-1}>Revisão {review.mode === "errors" ? "dos erros" : "das respostas"}</h1>
    <div className={styles.position}><span aria-live="polite">{review.mode === "errors" ? `Erro ${review.index + 1} de ${items.length}` : `Questão ${review.index + 1} de ${items.length}`}</span><span>{subjects[question.subject] ?? question.subject}</span></div>
    <progress className={base.progress} value={review.index + 1} max={items.length} aria-label={`Revisão: ${review.index + 1} de ${items.length}`} />
    <h2 className={styles.question}>{questionPrompt(question)}</h2>
    <QuestionFigure question={question}/>
    <p className={styles.original}>Questão {question.position} do teste · {question.correct ? "Você acertou" : "Você errou"}</p>
    <div className={styles.answer}><span>Sua resposta:</span><b className={base.letter}>{question.answer}</b><span>{question.answer==="-"?"Não respondida":question.options["ABCDE".indexOf(question.answer)]}</span></div>
    <div className={`${styles.answer} ${styles.correct}`}><span>Correta:</span><b className={base.letter}>{question.correctAnswer}</b><span>{question.options["ABCDE".indexOf(question.correctAnswer)]}</span></div>
    <div className={styles.explanation}><h2>Entenda</h2><p>{question.explanation}</p></div>
    <button className={base.continue} onClick={() => setReview(review.index + 1 < items.length ? { ...review, index: review.index + 1 } : null)}>{review.index + 1 < items.length ? "Próxima explicação" : "Concluir revisão"}<Image src="/icons/arrow-right.svg" width={23} height={23} alt="" /></button>
    {review.index > 0 && <button className={base.back} onClick={() => setReview({ ...review, index: review.index - 1 })}>Explicação anterior</button>}
    <button className={styles.secondary} onClick={() => setReview(null)}>Ver resumo</button>
    {studyHref && <Link className={base.returnLink} href={studyHref}>Voltar para Estudos</Link>}
  </section>;
  return <section className={styles.summary}>
    <h1 className={styles.title} ref={heading} tabIndex={-1}>Seu resultado</h1>
    <p className={styles.score}>{score}</p>
    <p className={styles.intro}>{errors.length ? "Conteúdos para revisar:" : "Você acertou todas. Revise as explicações."}</p>
    {errors.length > 0 && <ol className={styles.topics}>{errors.map((q, index) => <li key={q.id}>
      <button onClick={() => setReview({ mode: "errors", index })} aria-label={`Revisar erro ${index + 1}: ${subjects[q.subject] ?? q.subject}, ${q.topic}`}>
        <span className={styles.number} aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
        <span className={styles.topic}><span>{subjects[q.subject] ?? q.subject}</span><strong>{q.topic}</strong></span>
        <Image src="/icons/arrow-right.svg" width={25} height={25} alt="" />
      </button>
    </li>)}</ol>}
    <button className={base.continue} onClick={() => setReview({ mode: errors.length ? "errors" : "all", index: 0 })}>{errors.length ? `Revisar ${errors.length === 1 ? "o erro" : `os ${errors.length} erros`}` : "Revisar respostas"}<Image src="/icons/arrow-right.svg" width={23} height={23} alt="" /></button>
    {errors.length > 0 && <button className={base.back} onClick={() => setReview({ mode: "all", index: 0 })}>Ver todas as respostas</button>}
    <Link className={`${styles.secondary} ${styles.secondaryLink}`} href={preview?"/simulados/preview":"/simulados"}>Fazer outro simulado</Link>
    {studyHref && <Link className={base.returnLink} href={studyHref}>Voltar para Estudos</Link>}
    {!saved && !studyHref && <SaveResult preview={preview} />}
    {afterSummary}
  </section>;
}

function SaveResult({ preview }: { preview: boolean }) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "busy" | "login" | "expired" | "error">("idle");
  const lock = useRef(false);
  async function save() {
    if (preview || lock.current) return;
    lock.current = true; setState("busy");
    try {
      const response = await fetch("/api/quiz/saved", { method: "POST", credentials: "same-origin", cache: "no-store", signal: AbortSignal.timeout(15000) });
      if (response.ok) { router.push("/quiz/result/saved"); return; }
      setState(response.status === 401 ? "login" : response.status === 404 ? "expired" : "error");
    } catch { setState("error"); }
    finally { lock.current = false; }
  }
  return <div>
    <button className={base.back} disabled={preview || state === "busy"} onClick={save}>{state === "busy" ? "Salvando…" : "Salvar na minha conta"}</button>
    <div role="status" aria-live="polite">
      {state === "login" && <p className={styles.intro}><Link href="/login">Entre</Link> ou <Link href="/cadastro">crie uma conta</Link> neste navegador para salvar seu resultado.</p>}
      {state === "expired" && <p className={styles.intro}>O prazo terminou ou esta tentativa não está disponível para salvar. Confira seu <Link href="/quiz/result/saved">último resultado salvo</Link>.</p>}
      {state === "error" && <p className={styles.intro}>Não foi possível confirmar. Tente salvar novamente; o resultado não será duplicado.</p>}
    </div>
  </div>;
}
