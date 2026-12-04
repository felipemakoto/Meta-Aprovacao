import type { PracticeReview as Review } from "@/lib/quiz/history-contract";
import { subjects } from "@/lib/quiz/practice-contract";
import styles from "./history.module.css";
import QuestionFigure, { questionPrompt } from "../quiz/question-figure";
export default function PracticeReview({review}:{review:Review}) {
 const question={id:review.questionId,statement:review.statement};
 return <section className={styles.detail}>
 <p className={styles.label}>{subjects[review.subject as keyof typeof subjects] ?? review.subject} · {review.topic}</p>
 <h1 id="practice-review-title" tabIndex={-1} className={styles.title}>Revisão da questão</h1>
 <p>{review.correct?"Você acertou.":"Vamos revisar."}</p>
 <h2 className={styles.score}>{questionPrompt(question)}</h2>
 <QuestionFigure question={question}/>
 <ol type="A" className={styles.options}>{review.options.map((option,i)=><li key={i}>{option}</li>)}</ol>
 <p className={styles.message}>Sua resposta: <strong>{review.answer}</strong> · Correta: <strong>{review.correctAnswer}</strong></p>
 <section className={styles.explanation}><h2>Entenda</h2><p>{review.explanation}</p></section>
 </section>;
}
