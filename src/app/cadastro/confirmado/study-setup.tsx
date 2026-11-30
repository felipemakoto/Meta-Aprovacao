"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { applyPreferences, type Preferences } from "@/lib/account/settings-device";
import styles from "../signup.module.css";

const exams = [
  { value: "etec", label: "ETEC", detail: "Vestibulinho" },
  { value: "if", label: "Instituto Federal", detail: "Processo seletivo do IFSP" },
  { value: "both", label: "As duas provas", detail: "ETEC e IFSP" },
];
const studyTimes = [5, 10, 15, 30];

export default function StudySetup({ preferences, preview = false }: { preferences: Preferences; preview?: boolean }) {
  const router = useRouter();
  const [institution, setInstitution] = useState(preferences.institution);
  const [minutes, setMinutes] = useState(studyTimes.includes(preferences.minutes) ? preferences.minutes : 15);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (preview) { router.push("/quiz/preview"); return; }
    setBusy(true);
    setFailed(false);
    const next = { ...preferences, institution, minutes, dailyGoal: minutes <= 10 ? Math.min(preferences.dailyGoal, 5) : preferences.dailyGoal };
    try {
      const response = await fetch("/api/account/settings", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "save", preferences: next }),
        signal: AbortSignal.timeout(15000),
      });
      if (response.status === 401) { router.replace("/login"); return; }
      if (!response.ok) throw new Error();
      applyPreferences(next);
      router.push("/quiz");
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  return <form className={styles.panel} onSubmit={save}>
    <fieldset className={styles.fields} disabled={busy}>
      <fieldset className={styles.setupGroup}>
        <legend>Para qual prova você está se preparando?</legend>
        <div className={styles.examChoices}>
          {exams.map(exam => (
            <label className={styles.examChoice} key={exam.value}>
              <input type="radio" name="onboarding-exam" value={exam.value} checked={institution === exam.value} onChange={() => setInstitution(exam.value)} />
              <span><strong>{exam.label}</strong><small>{exam.detail}</small></span>
              <span className={styles.choiceMark} aria-hidden="true"><Check size={13} /></span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className={styles.setupGroup}>
        <legend>Quanto tempo você tem por dia?</legend>
        <div className={styles.timeChoices}>
          {studyTimes.map(time => (
            <label className={styles.timeChoice} key={time}>
              <input type="radio" name="onboarding-time" value={time} checked={minutes === time} onChange={() => setMinutes(time)} />
              <span className={styles.timeValue}>{time}</span><span>minutos</span>
            </label>
          ))}
        </div>
      </fieldset>
      <button className={styles.submit}>{busy ? "Salvando…" : "Salvar e começar diagnóstico"}</button>
    </fieldset>
    {failed && <p role="alert">Não foi possível salvar suas preferências. Tente novamente.</p>}
    <Link className={styles.skip} href={preview ? "/quiz/preview" : "/quiz"}>Começar sem definir uma meta</Link>
  </form>;
}
