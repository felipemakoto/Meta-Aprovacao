"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { parseCatalog } from "@/lib/quiz/simulation-contract";
import { startSimulation } from "@/lib/quiz/simulation-client";
import { useDailyLimits } from "@/lib/quiz/use-daily-limits";
import styles from "./dashboard.module.css";

export default function StartQuickSimulation() {
  const router = useRouter();
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { limits, failed, refresh } = useDailyLimits(false, false);
  const exhausted = limits?.simulations.remaining === 0;
  const resetAt = exhausted ? Date.parse(limits.resetsAt) : null;
  const [clock, setClock] = useState<number | null>(null);
  useEffect(() => {
    if (resetAt === null) return;
    const tick = () => setClock(Date.now());
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [resetAt]);
  const seconds = resetAt !== null && clock !== null ? Math.max(0, Math.ceil((resetAt - clock) / 1000)) : null;
  const countdown = seconds === null ? "" : [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(value => String(value).padStart(2, "0")).join(":");

  async function start() {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/simulations", { cache: "no-store", signal: AbortSignal.timeout(10000) });
      if (response.status === 401) throw new Error("Entre novamente para iniciar um simulado.");
      if (!response.ok) throw new Error("Não foi possível carregar os simulados. Tente novamente.");
      const quick = parseCatalog((await response.json()).items).find(item => item.count === 10 && item.subject === null && item.title === "Simulado rápido");
      if (!quick) throw new Error("O simulado rápido está indisponível no momento.");
      router.push(await startSimulation(quick.id));
    } catch (cause) {
      setError(cause instanceof Error && cause.name === "Error" ? cause.message : "Confira sua conexão e tente novamente.");
      pending.current = false;
      setBusy(false);
      void refresh();
    }
  }

  return <>
    <div className={styles.nextStudyAction}>
      <button type="button" className={styles.primary} disabled={busy || (!limits && !failed)} onClick={() => void start()}>
        {busy ? "Preparando…" : exhausted ? "Retomar simulado" : "Iniciar simulado"}
      </button>
      {(!limits || !limits.hasPremium) && <p className={styles.quickStatus}>
        {!limits ? (failed ? "O saldo será verificado ao iniciar." : "Verificando disponibilidade…") :
          !exhausted ? "Simulado gratuito disponível hoje." :
          seconds === 0 ? "Verificando renovação do limite…" :
          <>Novo simulado em <span role="timer">{countdown || "—"}</span></>}
      </p>}
    </div>
    {error && <p className={styles.quickError} role="alert">{error}</p>}
  </>;
}
