"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import styles from "./premium-activation.module.css";

export default function PremiumActivation({ title, description, href }: { title: string; description: string; href?: string }) {
  return <div className={styles.activation}>
    <span className={styles.seal} aria-hidden="true">
      <svg viewBox="0 0 24 24" width="24" height="24" fill="none">
        <path d="m5 12 4 4 10-10" pathLength="1" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
    <div role="status">
      <strong>{title}</strong>
      <p>{description}</p>
    </div>
    {href && <Link href={href}>{href === "/dashboard/preview" ? "Voltar aos estudos" : "Abrir recursos Premium"}</Link>}
  </div>;
}

const activationKey = "meta:premium-activation-seen";

export function PaidPremiumActivation({ confirmedAt, preview = false, inWorkspace = false }: { confirmedAt: string; preview?: boolean; inWorkspace?: boolean }) {
  const [visible, setVisible] = useState(preview);
  useEffect(() => {
    if (preview) return;
    const frame = requestAnimationFrame(() => {
      try {
        if (localStorage.getItem(activationKey) === confirmedAt) return;
        localStorage.setItem(activationKey, confirmedAt);
      } catch { /* Confirmation also works when storage is unavailable. */ }
      setVisible(true);
    });
    return () => cancelAnimationFrame(frame);
  }, [confirmedAt, preview]);

  if (!visible) return null;
  return <div className={styles.paid}><PremiumActivation title="Seu Premium está ativo!" description={preview ? "Prévia da confirmação. Nenhuma cobrança foi realizada." : "Pagamento confirmado. Os recursos Premium já estão disponíveis na sua conta."} href={preview ? "/dashboard/preview" : inWorkspace ? undefined : "/premium/estudos"} /></div>;
}
