import Link from "next/link";
import { ArrowRight, BookOpen, Timer } from "lucide-react";
import type { SimulationResult } from "@/lib/quiz/simulation-contract";
import { studyFocus } from "@/lib/quiz/study-focus";
import styles from "./simulations.module.css";

export default function SimulationOffer({ result, preview }: { result: SimulationResult; preview: boolean }) {
  const repeatedTopic = studyFocus(result).sort((a, b) => b.positions.length - a.positions.length)
    .find(topic => topic.positions.length >= 2);
  const resource = repeatedTopic ? "reviews" : "realistic";
  const Icon = repeatedTopic ? BookOpen : Timer;

  return <section className={styles.resultOffer} aria-labelledby="first-simulation-offer-title">
    <Icon size={22} aria-hidden="true" />
    <div>
      <h2 id="first-simulation-offer-title">{repeatedTopic ? <>Revise {repeatedTopic.topic} com flashcards</> : "Experimente o formato da prova completa"}</h2>
      <p>{repeatedTopic
        ? "A revisão espaçada do Premium traz de volta os cartões dos assuntos que você precisa praticar."
        : "Com o Premium, você pode treinar com simulados cronometrados no formato da ETEC ou do IFSP."}</p>
      <Link href={`${preview ? "/premium/preview" : "/premium"}?origem=simulado&recurso=${resource}`}>
        {repeatedTopic ? "Conhecer a revisão Premium" : "Conhecer o simulado Premium"}<ArrowRight size={18} aria-hidden="true" />
      </Link>
    </div>
  </section>;
}
