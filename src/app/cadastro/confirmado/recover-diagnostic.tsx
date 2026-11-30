"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { trainingHref, trainingOrigin, type TrainingHref } from "@/lib/quiz/training-link";

export default function RecoverDiagnostic({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [status, setStatus] = useState<"checking" | "finished" | "error">("checking");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/quiz/saved", {
      method: "POST", cache: "no-store",
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]),
    }).then(async response => {
      if (controller.signal.aborted) return;
      if (!response.ok && response.status !== 404) { setStatus("error"); return; }
      let resumeStudy: TrainingHref | null = null;
      try {
        const saved = sessionStorage.getItem("meta:resume-study");
        sessionStorage.removeItem("meta:resume-study");
        const pending = JSON.parse(saved ?? "null");
        const issuedAt = typeof pending === "number" ? pending : pending?.issuedAt;
        if (typeof issuedAt === "number" && issuedAt > Date.now() - 600000 && issuedAt <= Date.now()) {
          resumeStudy = trainingHref(trainingOrigin(pending?.origin));
        }
      } catch { /* The default page still works without tab storage. */ }
      if (resumeStudy) router.replace(resumeStudy);
      else if (response.ok) router.replace("/quiz/result/saved?inicio=1");
      else {
        // A returning Google user with a saved diagnosis can go straight to Estudos.
        const saved = await fetch("/api/quiz/saved", {
          cache: "no-store", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(4000)]),
        }).catch(() => null);
        if (controller.signal.aborted) return;
        if (saved?.ok) router.replace("/dashboard");
        else setStatus("finished");
      }
    }).catch(() => {
      if (!controller.signal.aborted) setStatus("error");
    });
    return () => controller.abort();
  }, [retry, router]);

  if (status === "checking") return <p role="status">Verificando se há um diagnóstico para salvar…</p>;
  return <>
    {status === "error" && <p role="status">Não foi possível verificar seu diagnóstico.{" "}
      <button type="button" onClick={() => { setStatus("checking"); setRetry(n => n + 1); }}>Tentar novamente</button>
    </p>}
    {children}
  </>;
}
