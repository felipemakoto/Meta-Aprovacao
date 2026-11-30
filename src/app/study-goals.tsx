"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { devicePreferences, preferenceEvent } from "@/lib/account/settings-device";
import { daysToExam, preferenceDefaults, type Preferences } from "@/lib/account/settings-contract";
import type { StudyRoutine } from "@/lib/quiz/study-routine";
import styles from "./study-goals.module.css";

export default function StudyGoals({ routine, preview = false }: {
  routine: StudyRoutine | null;
  preview?: boolean;
}) {
  const [preferences, setPreferences] = useState<Preferences | null>(preview ? { ...preferenceDefaults, dailyGoal: 5, minutes: 10 } : null);
  useEffect(() => {
    if (preview) return;
    const update = () => setPreferences(devicePreferences() ?? preferenceDefaults);
    update();
    window.addEventListener(preferenceEvent, update);
    return () => window.removeEventListener(preferenceEvent, update);
  }, [preview]);

  if (!preferences) return null;
  const { institution, course, school, dailyGoal, weekdays, minutes, examDate, dashboard } = preferences;
  const days = daysToExam(examDate);
  const goalMet = !!routine && routine.answeredToday >= dailyGoal;
  return <section className={styles.goals} aria-labelledby="study-goals-title" data-goal-priority={dashboard === "goals"}>
    <div className={styles.heading}>
      <h2 id="study-goals-title">Sua meta de hoje</h2>
    </div>
    {routine ? <>
      <p><strong>{goalMet ? "Meta concluída. " : ""}{routine.answeredToday} de {dailyGoal} questões</strong> respondidas</p>
      <progress value={Math.min(routine.answeredToday, dailyGoal)} max={dailyGoal} aria-label="Questões respondidas da meta de hoje" />
    </> : <p>Meta de {dailyGoal} questões por dia.</p>}
    <p>{institution === "both" ? "ETEC e IF" : institution.toUpperCase()}{course && ` · ${course}`}{school && ` · ${school}`} · {weekdays.length * minutes} minutos de estudo por semana</p>
    {days !== null && <p>{days > 0 ? `${days} dias até a prova` : days === 0 ? "Sua prova é hoje." : "A data de prova informada já passou."}</p>}
    {!preview && <Link href="/configuracoes?secao=goals">Ajustar objetivos</Link>}
  </section>;
}
