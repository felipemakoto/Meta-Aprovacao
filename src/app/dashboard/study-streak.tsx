"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Check, Flame, Gift, Trophy } from "lucide-react";
import { isRewardDate, type StudyRoutine } from "@/lib/quiz/study-routine";
import PremiumActivation from "../premium/premium-activation";
import styles from "./study-streak.module.css";

const rewardMilestone = 7;
const milestones = [14, 30];
const weekLength = 7;
const dateFormat = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", timeZone: "America/Sao_Paulo" });

export default function StudyStreak({ routine, preview, pushAvailable = false }: { routine: StudyRoutine; preview: boolean; pushAvailable?: boolean }) {
  const [redeemed, setRedeemed] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const claiming = useRef(false);
  const rewardUntil = redeemed ?? routine.rewardUntil;
  const earned = routine.bestStreak >= rewardMilestone;
  const until = rewardUntil ? dateFormat.format(new Date(rewardUntil)) : null;
  const week = Math.floor(Math.max(0, routine.streak - 1) / weekLength);
  const firstDay = week * weekLength + 1;
  const lastDay = firstDay + weekLength - 1;

  async function claim() {
    if (claiming.current || !earned || rewardUntil) return;
    if (preview) {
      setRedeemed(new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString());
      setMessage("");
      return;
    }
    claiming.current = true;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/account/study-reward", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
        signal: AbortSignal.timeout(10000),
      });
      const result = await response.json();
      if (response.ok && isRewardDate(result.rewardUntil)) {
        setRedeemed(result.rewardUntil);
      } else if (result.error === "premium_active") {
        setMessage("Seu Premium está ativo. A recompensa fica disponível para quando seu acesso terminar.");
      } else if (result.error === "login_required") {
        setMessage("Entre novamente na sua conta para resgatar.");
      } else {
        setMessage("Não foi possível resgatar agora. Tente novamente.");
      }
    } catch {
      setMessage("Não foi possível confirmar o resgate. Tente novamente.");
    } finally {
      claiming.current = false;
      setBusy(false);
    }
  }

  return <section className={styles.card} aria-labelledby="study-streak-title">
    <div className={styles.header}>
      <div className={styles.flame}><Flame size={24} aria-hidden="true" /></div>
      <div>
        <h2 id="study-streak-title">Ofensiva de estudo</h2>
        <p>{routine.streak > 0 ? <><strong>{routine.streak}</strong> {routine.streak === 1 ? "dia seguido" : "dias seguidos"}</> : "Uma atividade concluída já começa sua sequência."}</p>
      </div>
      {routine.bestStreak > 0 && <p className={styles.record}>Recorde <strong>{routine.bestStreak} {routine.bestStreak === 1 ? "dia" : "dias"}</strong></p>}
    </div>
    <div className={styles.calendar}>
      <ol className={styles.track} start={firstDay} aria-label={`Dias ${firstDay} a ${lastDay} da ofensiva`}>
        {Array.from({ length: weekLength }, (_, index) => {
          const day = firstDay + index;
          const completed = routine.streak >= day;
          return <li key={day} data-completed={completed} data-reward={day === rewardMilestone}>
            <span className={styles.day} aria-hidden="true">
              {day}
              {completed ? <Check className={styles.dayCheck} size={12} strokeWidth={3} /> : day === rewardMilestone && <Gift className={styles.dayCheck} size={12} />}
            </span>
            <span className={styles.srOnly}>Dia {day}{completed ? " concluído" : " pendente"}{day === rewardMilestone ? ", recompensa de Premium" : ""}</span>
          </li>;
        })}
      </ol>
    </div>
    {redeemed && until ? <PremiumActivation title="Recompensa resgatada" description={preview ? "Prévia do resgate. Nenhum acesso foi alterado." : `Você ganhou 3 dias de Premium. Acesso até ${until}.`} href={preview ? undefined : "/premium/estudos"} /> : <div className={styles.reward}>
      <div>
        <h3>{until ? "Recompensa resgatada" : "3 dias de Premium grátis"}</h3>
        <p>{until ? `Seu resgate liberou acesso até ${until}.` : earned ? "Você completou 7 dias seguidos. Acesso sem cartão e sem renovação automática." : "Complete 7 dias seguidos para liberar. Resgate único por conta."}</p>
      </div>
      {earned && !until && <button className={styles.claim} type="button" disabled={busy} onClick={claim}>{busy ? "Resgatando…" : "Resgatar Premium"}</button>}
    </div>}
    <p className={styles.status} role="status">{message}</p>
    <ul className={styles.milestones} aria-label="Conquistas de estudo">
      {milestones.map(days => <li key={days} data-earned={routine.bestStreak >= days}><Trophy size={16} aria-hidden="true" /> {days} dias <span>{routine.bestStreak >= days ? "Conquistado" : "Em aberto"}</span></li>)}
    </ul>
    {(preview || pushAvailable) && <Link className={styles.reminderLink} href={preview ? "/configuracoes/preview" : "/configuracoes?secao=notifications"}>Lembretes da ofensiva</Link>}
  </section>;
}
