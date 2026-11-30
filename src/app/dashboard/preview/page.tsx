import { notFound } from "next/navigation";
import Dashboard from "../dashboard";
export const dynamic = "force-dynamic";
export const metadata = { title: "Prévia de Estudos", robots: { index: false, follow: false } };
export default async function DashboardPreview({ searchParams }: { searchParams: Promise<{ state?: string; score?: string; treino?: string; ofensiva?: string }> }) {
  if (process.env.NODE_ENV !== "development") notFound();
  const { state, score, treino, ofensiva } = await searchParams;
  const correct = score === "10" ? 10 : score === "0" ? 0 : 7;
  const recovery = treino === "recuperacao" && !state && correct < 10;
  const streak = typeof ofensiva === "string" && /^\d{1,4}$/.test(ofensiva) ? Number(ofensiva) : 3;
  return <Dashboard preview plan={state === "error" ? "unknown" : "normal"} recovery={recovery} focusTopic={recovery ? "Porcentagem" : undefined}
    routine={recovery ? { answeredToday: 2, streak, bestStreak: streak, rewardUntil: null } : null}
    emailReminder={recovery ? { enabled: false, available: true } : null}
    activity={state==="error"?null:state==="empty"?{answered:0,correct:0,simulations:0}:{answered:60,correct:42,simulations:2}} summary={state === "error" ? null : state === "empty" ? { answered: 0, correct: 0, latest: null } : {
    answered: 10, correct, latest: { id: "00000000-0000-4000-8000-000000000018", completedAt: "2026-09-29T12:00:00Z", total: 10, score: correct },
  }} />;
}
