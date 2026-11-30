import Image from "next/image";
import Link from "next/link";
import {studyFocus} from "@/lib/quiz/study-focus";
import type {QuizResult} from "@/lib/quiz/result-contract";
import base from "../quiz.module.css";
import styles from "./result.module.css";
import StudyEmailReminder from "../../study-email-reminder";
import { premiumMonthlyTotal } from "@/lib/subscriptions/contract";
import StudyFlashcard from "../../premium/estudos/study-flashcard";

const subjects:Record<string,string>={matematica:"Matemática",portugues:"Português",ciencias:"Ciências",historia:"História",geografia:"Geografia"};
const monthlyPrice = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(premiumMonthlyTotal);
export default function IntroResult({result,continueHref="/cadastro",preview=false,emailReminder}:{result:QuizResult;continueHref?:string;preview?:boolean;emailReminder?:{enabled:boolean;available:boolean}|null}) {
  const topics=studyFocus(result),missed=result.total-result.score;
  const saved = continueHref === "/dashboard";
  const practiceHref = saved && missed ? (preview ? "/questoes/preview" : "/questoes?treino=1") : (preview ? "/simulados/preview" : "/simulados");
  const percent = Math.round(result.score / result.total * 100);
  const examples = [...result.questions.filter(q => !q.correct), ...result.questions.filter(q => q.correct)].slice(0, 2);
  const priority = [...topics].sort((a, b) => b.positions.length - a.positions.length)[0];
  const flashcard = priority ? result.questions[priority.positions[0] - 1] : result.questions[0];
  const sampleIds = new Set(examples.map(question => question.id));
  const premiumBenefit = missed
    ? "Use a revisão espaçada e os flashcards para voltar aos assuntos em que você teve dificuldade."
    : "Use o Simulado Realista para praticar no formato da prova e acompanhar seu desempenho.";
  const premiumResource = missed ? "reviews" : "realistic";
  return <section className={styles.summary}>
    <p className={base.stepLabel}>Teste inicial concluído</p>
    <h1 className={styles.title}>Raio-X do seu diagnóstico</h1>
    <div className={styles.diagnosticScore}>
      <div><strong>{percent}%</strong><span>{result.score} de {result.total} acertos</span></div>
      <meter min={0} max={result.total} value={result.score} aria-label="Acertos no diagnóstico" />
    </div>
    <p className={styles.intro}>{missed ? "Comece pelos assuntos das questões que você errou." : "Você acertou todas. Agora experimente questões no nível da prova."}</p>
    {missed>0&&<><h2 className={styles.focusTitle}>O que revisar</h2><ul className={`${styles.topics} ${styles.focusTopics}`}>{topics.map(topic=><li key={JSON.stringify([topic.subject,topic.topic])}>
      <div className={styles.topic}><span>{subjects[topic.subject]??topic.subject}</span><strong>{topic.topic}</strong><small>{topic.positions.length===1?"Errou a questão":"Errou as questões"} {topic.positions.join(", ")}</small></div>
    </li>)}</ul></>}
    <section className={styles.diagnosticAnswers} aria-labelledby="diagnostic-answers-title">
      <h2 id="diagnostic-answers-title" className={styles.focusTitle}>Gabarito e resoluções</h2>
      {examples.map(question => <details className={styles.diagnosticDisclosure} key={question.id}>
        <summary>Resolução da questão {question.position} <span>{question.topic}</span></summary>
        <div className={styles.diagnosticResolution}>
          <p>{question.statement}</p>
          <p><strong>{question.correctAnswer}. {question.options["ABCDE".indexOf(question.correctAnswer)]}</strong></p>
          <p>{question.explanation}</p>
        </div>
      </details>)}
      <details className={styles.diagnosticDisclosure}>
        <summary>Ver gabarito completo</summary>
        <ol className={styles.answerKey}>{result.questions.map(question => (
          <li key={question.id}>
            <strong>{question.correctAnswer}. {question.options["ABCDE".indexOf(question.correctAnswer)]}</strong>
            <span>{question.correct ? "Você acertou" : question.answer === "-" ? "Sem resposta" : `Sua resposta foi ${question.answer}`}{sampleIds.has(question.id) ? " · Resolução acima" : ""}</span>
          </li>
        ))}</ol>
      </details>
    </section>
    <section className={styles.nextStep} aria-labelledby="next-step-title">
      <p className={base.stepLabel}>Próximo passo</p><h2 id="next-step-title">{saved ? "Continue de onde parou." : "Faça um simulado de verdade."}</h2>
      <p>{saved && missed ? "Seu diagnóstico foi salvo. Pratique um dos assuntos que merecem revisão." : "Novas questões do banco ETEC/IFSP, com correção ao terminar."}</p>
      <Link className={`${base.continue} ${styles.actionLink}`} href={saved ? practiceHref : continueHref}>{saved ? "Fazer meu próximo treino" : "Fazer meu simulado"}<Image src="/icons/arrow-right.svg" width={23} height={23} alt=""/></Link>
      {saved && missed > 0 && <p className={styles.accountHint}>A partir do dia seguinte ao diagnóstico, você encontra o Treino de recuperação no topo de Estudos.</p>}
      {saved && <Link className={base.returnLink} href={preview ? "/dashboard/preview" : "/dashboard"}>Voltar para Estudos</Link>}
      {!saved && <p className={styles.accountHint}>{continueHref==="/cadastro"?"Crie sua conta grátis para continuar. Sem cartão.":"Escolha como quer continuar estudando."}</p>}
    </section>
    {continueHref==="/cadastro"&&<p className={styles.signin}>Já tem conta? <Link href="/login">Entrar</Link></p>}
    {saved && <section className={styles.diagnosticPremium} aria-labelledby="diagnostic-premium-title">
      <h2 id="diagnostic-premium-title">Experimente um flashcard</h2>
      <p>No Premium, a revisão espaçada traz os cartões de volta em intervalos que mudam conforme sua dificuldade.</p>
      {flashcard && <StudyFlashcard key={flashcard.id} card={{ ...flashcard, answer: flashcard.correctAnswer }}
        subject={subjects[flashcard.subject] ?? flashcard.subject} />}
      <p className={styles.diagnosticPrice}><strong>{monthlyPrice}/mês</strong> · Renovação mensal até o cancelamento.</p>
      <Link className={`${styles.secondary} ${styles.secondaryLink}`}
        href={preview ? `/premium/preview?origem=diagnostico&recurso=${premiumResource}` : `/premium/estudos?area=${premiumResource}&origem=diagnostico`}
        data-premium-benefit={premiumBenefit}>
        {missed ? "Ver revisão Premium" : "Ver simulado Premium"}
      </Link>
    </section>}
    {saved && emailReminder && <StudyEmailReminder {...emailReminder} preview={preview} />}
  </section>;
}
