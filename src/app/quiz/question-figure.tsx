import Image from "next/image";
import styles from "./quiz.module.css";

const illustratedId = /^a1157[012]00-0000-4000-8000-000000000(?:[0-4][0-9]{2}|500)$/;
const comicId = /^a1157100-0000-4000-8000-000000000(?:10[1-9]|11[0-9]|120)$/;
const figureMarker = "\n\nDados da figura: ";
const comicScene = " Dois estudantes abrem uma caixa com pincéis. No último quadro, um mostra um pincel ao lado de uma tela em branco.";
type Question = { id?: string; statement: string };

function figureParts(question: Question) {
  if (!question.id || !illustratedId.test(question.id)) return null;
  const index = question.statement.indexOf(figureMarker);
  if (index < 0) return null;
  const comic = comicId.test(question.id);
  return {
    src: `/images/questoes/ilustradas/${question.id}${comic ? "-arte" : ""}.webp`,
    height: comic ? 480 : 340,
    prompt: question.statement.slice(0, index),
    alt: question.statement.slice(index + figureMarker.length) + (comic ? comicScene : ""),
  };
}

export function questionPrompt(question: Question) {
  return figureParts(question)?.prompt ?? question.statement;
}

export default function QuestionFigure({ question, compact = false }: { question: Question; compact?: boolean }) {
  const data = figureParts(question);
  if (!data) return null;

  const image = <Image unoptimized src={data.src} alt={data.alt} width={840} height={data.height} />;
  if (compact) return <span className={styles.questionFigure}>{image}</span>;

  return <figure className={styles.questionFigure}>
    <a href={data.src} target="_blank" rel="noopener noreferrer">{image}<span className={styles.srOnly}> (ampliar em outra aba)</span></a>
    <figcaption>Toque ou clique na imagem para ampliar.</figcaption>
  </figure>;
}
