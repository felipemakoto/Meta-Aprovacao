"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Mail } from "lucide-react";
import styles from "./study-email-reminder.module.css";

const previewKey = "meta:study-email-preview";

export default function StudyEmailReminder({ enabled, available, preview = false, settings = false }: { enabled: boolean; available: boolean; preview?: boolean; settings?: boolean }) {
  const router = useRouter();
  const [active, setActive] = useState(enabled);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!preview) return;
    const frame = requestAnimationFrame(() => {
      try { setActive(sessionStorage.getItem(previewKey) === "enabled"); } catch { /* Preview still toggles without storage. */ }
    });
    return () => cancelAnimationFrame(frame);
  }, [preview]);
  if ((active && !settings) || (!active && !available && !error && !settings)) return null;

  async function toggle() {
    const next = !active;
    if (preview) {
      setActive(next);
      try { sessionStorage.setItem(previewKey, next ? "enabled" : "disabled"); } catch { /* Preview has no server state. */ }
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/account/study-email", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: next }), signal: AbortSignal.timeout(9000),
      });
      if (response.status === 409) { setError("O período de lembretes deste diagnóstico já terminou."); return; }
      if (!response.ok) throw Error();
      setActive(next);
      router.refresh();
    } catch {
      setError("Não foi possível confirmar a alteração. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  return <section className={styles.card} id="lembretes" aria-labelledby="study-email-title">
    <Mail size={22} className={styles.icon} aria-hidden="true" />
    <div className={styles.copy}>
      <h2 id="study-email-title">Lembretes de estudo por e-mail</h2>
      <p>Receba um link direto para o treino nos dias 1, 3 e 7 após salvar seu primeiro diagnóstico.</p>
      <p role="status">{error || (preview ? (active ? "Lembretes ativados na prévia." : "Prévia ilustrativa.") : active ? "Lembretes ativados." : settings && !available ? "Disponível durante os primeiros sete dias após salvar o diagnóstico, quando o serviço de e-mail estiver ativo." : "")}</p>
    </div>
    {(active || available) && <button type="button" disabled={busy} onClick={() => void toggle()}>{busy ? "Salvando…" : active ? "Desativar lembretes" : "Ativar lembretes"}</button>}
  </section>;
}
