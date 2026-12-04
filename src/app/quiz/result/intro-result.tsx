import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Check, ChevronDown, ClipboardList, FileText, Minus, X } from "lucide-react";
import {studyFocus} from "@/lib/quiz/study-focus";
import type {QuizResult} from "@/lib/quiz/result-contract";
import base from "../quiz.module.css";
import styles from "./result.module.css";
import StudyEmailReminder from "../../study-email-reminder";
import StudyFlashcard from "../../premium/estudos/study-flashcard";
import QuestionFigure, { questionPrompt } from "../question-figure";
import { recordRetentionEvent } from "@/lib/retention-events";

const subjects:Record<string,string>={matematica:"Matemática",portugues:"Português",ciencias:"Ciências",historia:"História",geografia:"Geografia"};
export default function IntroResult({result,continueHref="/cadastro",preview=false,emailReminder}:{result:QuizResult;continueHref?:string;preview?:boolean;emailReminder?:{enabled:boolean;available:boolean}|null}) {
  const topics=studyFocus(result),missed=result.total-result.score;
  const saved = continueHref === "/dashboard";
  const practiceHref = saved && missed ? (preview ? "/questoes/preview" : "/questoes?treino=1") : (preview ? "/simulados/preview" : "/simulados");
  const percent = Math.round(result.score / result.total * 100);
  const examples = [...result.questions.filter(q => !q.correct), ...result.questions.filter(q => q.correct)].slice(0, 2);
  const priority = [...topics].sort((a, b) => b.positions.length - a.positions.length)[0];
  const flashcard = priority ? result.questions[priority.positions[0] - 1] : result.questions[0];
  const premiumResource = missed ? "reviews" : "realistic";
  return <section className={styles.summary}>
    <p className={base.stepLabel}>Teste inicial concluído</p>
    <h1 className={styles.title}>Raio-X do seu diagnóstico</h1>
    <div className={styles.diagnosticScore}>
      <div className={styles.diagnosticScoreLabel}><strong>{percent}%</strong><span>{result.score} de {result.total} acertos</span></div>
      <div className={styles.diagnosticTrack} role="meter" aria-label="Acertos no diagnóstico" aria-valuemin={0} aria-valuemax={result.total} aria-valuenow={result.score}>
        <span style={{ width: `${result.score / result.total * 100}%` }} />
      </div>
    </div>
    <p className={styles.intro}>{missed ? "Comece pelos assuntos das questões que você errou." : "Você acertou todas. Agora experimente questões no nível da prova."}</p>
    {missed>0&&<><h2 className={styles.focusTitle}>O que revisar</h2><ul className={`${styles.topics} ${styles.focusTopics}`}>{topics.map(topic=><li key={JSON.stringify([topic.subject,topic.topic])}>
      <div className={styles.topic}><span>{subjects[topic.subject]??topic.subject}</span><strong>{topic.topic}</strong><small>{topic.positions.length===1?"Errou a questão":"Errou as questões"} {topic.positions.join(", ")}</small></div>
    </li>)}</ul></>}
    <section className={styles.diagnosticAnswers} aria-labelledby="diagnostic-answers-title">
      <h2 id="diagnostic-answers-title" className={styles.focusTitle}>Gabarito e resoluções</h2>
      {examples.map(question => <details className={styles.diagnosticDisclosure} key={question.id}>
        <summary>
          <span className={styles.disclosureIcon}><FileText size={18} aria-hidden="true" /></span>
          <span className={styles.disclosureText}><strong>Resolução da questão {question.position}</strong><small>{question.topic}</small></span>
          <ChevronDown className={styles.disclosureChevron} size={18} aria-hidden="true" />
        </summary>
        <div className={styles.diagnosticResolution}>
          <p>{questionPrompt(question)}</p>
          <QuestionFigure question={question}/>
          <p><strong>{question.correctAnswer}. {question.options["ABCDE".indexOf(question.correctAnswer)]}</strong></p>
          <p>{question.explanation}</p>
        </div>
      </details>)}
      <details className={styles.diagnosticDisclosure}>
        <summary>
          <span className={styles.disclosureIcon}><ClipboardList size={18} aria-hidden="true" /></span>
          <span className={styles.disclosureText}><strong>Ver gabarito completo</strong></span>
          <ChevronDown className={styles.disclosureChevron} size={18} aria-hidden="true" />
        </summary>
        <ol className={styles.answerKey} role="list">{result.questions.map(question => {
          const blank = question.answer === "-";
          const status = question.correct ? "correct" : blank ? "blank" : "incorrect";
          const StatusIcon = question.correct ? Check : blank ? Minus : X;
          return <li key={question.id} data-answer-status={status}>
            <span className={styles.answerKeyIcon}><StatusIcon size={18} strokeWidth={2.5} aria-hidden="true" /></span>
            <div className={styles.answerKeyContent}>
              <div className={styles.answerKeyHeading}>
                <strong>Questão {question.position}</strong>
                <span className={styles.answerKeyStatus}>{question.correct ? "Acertou" : blank ? "Em branco" : "Errou"}</span>
              </div>
              <div className={styles.answerKeyDetail}>
                {status === "incorrect" && <span>Você marcou <strong>{question.answer}</strong></span>}
                <span>Correta <strong>{question.correctAnswer}. {question.options["ABCDE".indexOf(question.correctAnswer)]}</strong></span>
              </div>
            </div>
          </li>;
        })}</ol>
      </details>
    </section>
    {saved ? <section className={styles.diagnosticPremium} aria-labelledby="diagnostic-premium-title">
      <h2 id="diagnostic-premium-title">{missed && priority ? `Experimente um flashcard de ${priority.topic}` : "Experimente um flashcard"}</h2>
      <p>{missed ? "No Premium, os cartões voltam em intervalos ajustados à sua dificuldade." : "No Premium, você também pode treinar com simulados cronometrados no formato da prova."}</p>
      {flashcard && <StudyFlashcard key={flashcard.id} card={{ ...flashcard, answer: flashcard.correctAnswer }}
        subject={subjects[flashcard.subject] ?? flashcard.subject} />}
      <div className={styles.diagnosticActions}>
        <Link className={`${base.continue} ${styles.actionLink} ${styles.premiumAction}`}
          href={`${preview ? "/premium/preview" : "/premium"}?origem=diagnostico&recurso=${premiumResource}`}
          onClick={() => { if (!preview) recordRetentionEvent("diagnostic_gate_click"); }}>Ver o plano Premium</Link>
        <Link className={`${styles.secondary} ${styles.secondaryLink} ${styles.freeAction}`} href={practiceHref}>
          Fazer meu próximo treino grátis <ArrowRight size={18} aria-hidden="true" />
        </Link>
      </div>
      <Link className={base.returnLink} href={preview ? "/dashboard/preview" : "/dashboard"}>Voltar para Estudos</Link>
    </section> : <section className={styles.nextStep} aria-labelledby="next-step-title">
      <p className={base.stepLabel}>Próximo passo</p><h2 id="next-step-title">Faça um simulado de verdade.</h2>
      <p>Novas questões do banco ETEC/IFSP, com correção ao terminar.</p>
      <Link className={`${base.continue} ${styles.actionLink}`} href={continueHref}>Fazer meu simulado<Image src="/icons/arrow-right.svg" width={23} height={23} alt=""/></Link>
      <p className={styles.accountHint}>{continueHref==="/cadastro"?"Crie sua conta grátis para continuar. Sem cartão.":"Escolha como quer continuar estudando."}</p>
    </section>}
    {continueHref==="/cadastro"&&<p className={styles.signin}>Já tem conta? <Link href="/login">Entrar</Link></p>}
    {saved && emailReminder && <StudyEmailReminder {...emailReminder} preview={preview} />}
  </section>;
}
