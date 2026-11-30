"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell } from "lucide-react";
import { recordRetentionEvent } from "@/lib/retention-events";
import { usePwa } from "./pwa/provider";
import styles from "./study-email-reminder.module.css";

async function updateDevice(body: unknown, signal = AbortSignal.timeout(9000)) {
  const response = await fetch("/api/account/study-push", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal,
  });
  if (!response.ok) throw Error("study_push_unavailable");
  const { enabled } = await response.json();
  if (typeof enabled !== "boolean") throw Error("study_push_unavailable");
  return enabled;
}

export default function StudyPushReminder({ publicKey, preview = false }: { publicKey?: string; preview?: boolean }) {
  const { os, standalone } = usePwa();
  const worker = useRef<ServiceWorkerRegistration | null>(null);
  const subscription = useRef<PushSubscription | null>(null);
  const [status, setStatus] = useState<"loading" | "unsupported" | "blocked" | "ready">("loading");
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const requiresInstall = os === "ios" && standalone === false;

  useEffect(() => {
    if (preview || !publicKey || requiresInstall) return;
    const controller = new AbortController();
    async function load() {
      if (!window.isSecureContext || !("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        if (!controller.signal.aborted) setStatus("unsupported");
        return;
      }
      const loading = AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]);
      if (loading.aborted) return;
      const registration = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise<undefined>(resolve => loading.addEventListener("abort", () => resolve(undefined), { once: true })),
      ]);
      if (!registration?.active) {
        if (!controller.signal.aborted) setStatus("unsupported");
        return;
      }
      const current = await registration.pushManager.getSubscription();
      const active = current ? await updateDevice({ action: "status", endpoint: current.endpoint }, AbortSignal.any([controller.signal, AbortSignal.timeout(9000)])) : false;
      if (controller.signal.aborted) return;
      worker.current = registration;
      subscription.current = current;
      setEnabled(active);
      setStatus(Notification.permission === "denied" && !active ? "blocked" : "ready");
    }
    const frame = requestAnimationFrame(() => void load().catch(() => {
      if (!controller.signal.aborted) setStatus("unsupported");
    }));
    return () => { cancelAnimationFrame(frame); controller.abort(); };
  }, [publicKey, preview, requiresInstall]);

  async function toggle() {
    if (preview) { setEnabled(!enabled); return; }
    const registration = worker.current;
    if (!registration || !publicKey || busy) return;
    const enabling = !enabled;
    setBusy(true);
    setMessage("");
    try {
      if (enabled && subscription.current) {
        const current = subscription.current;
        await updateDevice({ action: "disable", endpoint: current.endpoint });
        setEnabled(false);
        await current.unsubscribe().catch(() => false);
        subscription.current = null;
      } else {
        const current = subscription.current ?? await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey });
        subscription.current = current;
        const active = await updateDevice({ action: "enable", subscription: current.toJSON() });
        setEnabled(active);
      }
    } catch {
      if (Notification.permission === "denied") setStatus("blocked");
      else setMessage("Não foi possível confirmar a alteração. Tente novamente.");
    } finally {
      if (enabling && os === "android") {
        if (Notification.permission === "granted") recordRetentionEvent("push_android_granted");
        if (Notification.permission === "denied") recordRetentionEvent("push_android_denied");
      }
      setBusy(false);
    }
  }

  if (!preview && !publicKey) return null;
  return <section className={styles.card} aria-labelledby="study-push-title">
    <Bell size={22} className={styles.icon} aria-hidden="true" />
    <div className={styles.copy}>
      <h2 id="study-push-title">Push da ofensiva</h2>
      <p>Receba até um aviso por dia neste aparelho se você ainda puder manter sua sequência.</p>
      {requiresInstall && !preview ? <p><Link href="/baixar">Adicione o app à Tela de Início</Link> e abra por lá para ativar o push.</p> :
        <p role="status">{message || (!preview && status === "blocked" ? "Permita notificações nas configurações do navegador e recarregue a página." : !preview && status === "unsupported" ? "Push indisponível neste navegador ou aplicativo." : enabled ? (preview ? "Push ativado na prévia." : "Push ativado neste aparelho.") : "")}</p>}
    </div>
    {(preview || (!requiresInstall && status === "ready")) && <button type="button" disabled={busy} onClick={() => void toggle()}>{busy ? "Salvando…" : enabled ? "Desativar push" : "Ativar push"}</button>}
  </section>;
}
