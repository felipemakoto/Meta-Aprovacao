"use client";

import { useState, type Ref } from "react";
import styles from "./study.module.css";
import QuestionFigure, { questionPrompt } from "../../quiz/question-figure";

const letters = "ABCDE";

export default function StudyFlashcard({ card, subject, remaining, disabled, buttonRef, onRevealChange }: {
  card: { id?: string; statement: string; options: readonly string[]; answer: string; explanation: string; topic: string };
  subject: string;
  remaining?: number;
  disabled?: boolean;
  buttonRef?: Ref<HTMLButtonElement>;
  onRevealChange?: (revealed: boolean) => void;
}) {
  const [revealed, setRevealed] = useState(false);

  function turn() {
    setRevealed(!revealed);
    onRevealChange?.(!revealed);
  }

  return <>
    <div className={styles.cardMeta}>
      <div><strong>{subject}</strong><span>{card.topic}</span></div>
      {remaining !== undefined && <span>{remaining} {remaining === 1 ? "cartão" : "cartões"}</span>}
    </div>
    <button ref={buttonRef} type="button" className={styles.flashcard} aria-pressed={revealed} disabled={disabled} onClick={turn}>
      <span key={String(revealed)} className={`${styles.cardFace} ${revealed ? styles.answerFace : ""}`}>
        {revealed ? <>
          <strong className={styles.cardLabel}>Resposta {card.answer}</strong>
          <strong>{card.options[letters.indexOf(card.answer)]}</strong>
          <span className={styles.cardStatement}>{card.explanation}</span>
          <span className={styles.cardHint}>Toque para voltar à pergunta</span>
        </> : <>
          <strong className={styles.cardLabel}>Pergunta</strong>
          <span className={styles.cardStatement}>{questionPrompt(card)}</span>
          <QuestionFigure question={card} compact/>
          <span className={styles.cardChoices}>{card.options.map((option, index) =>
            <span key={index}><b>{letters[index]}</b><span>{option}</span></span>
          )}</span>
          <span className={styles.cardHint}>Toque para revelar a resposta</span>
        </>}
      </span>
    </button>
  </>;
}
