import { redirect } from "next/navigation";
import { getVerifiedUser } from "@/lib/auth/user";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadDashboard } from "@/lib/quiz/dashboard-contract";
import Dashboard from "./dashboard";
import { statistics } from "@/lib/data/statistics";
import { readHistory } from "@/lib/data/history";
import { parseHistory } from "@/lib/quiz/history-contract";
import { toQuizResult } from "@/lib/quiz/result-contract";
import { studyFocus } from "@/lib/quiz/study-focus";

export const dynamic = "force-dynamic";
export const metadata = { title: "Seus estudos | Meta Aprovação", robots: { index: false, follow: false } };
export default async function DashboardPage() {
  const identity=getVerifiedUser().then(user=>user?.email_confirmed_at?user.id:null);
  const state = await loadDashboard({
    user: () => identity,
    read: async user => {
      const { data, error } = await createAdminClient().rpc("read_quiz_dashboard", { p_user_id: user });
      if (error) throw new Error("dashboard_unavailable");
      return data;
    },
  });
  if (state.kind === "login") redirect("/login");
  if (state.kind === "error") return <Dashboard summary={null}/>;
  const user = (await identity)!;
  const [stats, diagnostic, practice] = await Promise.allSettled([
    statistics(user, "all"),
    state.summary.latest ? createAdminClient().rpc("read_saved_quiz_result", { p_user_id: user }).then(({ data, error }) => {
      if (error || !data) return null;
      return studyFocus(toQuizResult(data))[0]?.topic ?? null;
    }) : Promise.resolve(null),
    readHistory(user, "practice", null).then(data => parseHistory(data, "practice").items[0] ?? null),
  ]);
  const activity = stats.status === "fulfilled" ? stats.value : null;
  const latestPractice = practice.status === "fulfilled" ? practice.value : null;
  const recentSimulation = activity?.recent[0];
  const lastDiagnostic = state.summary.latest;
  const diagnosticIsLatest = lastDiagnostic &&
    Date.parse(lastDiagnostic.completedAt) >= Math.max(Date.parse(latestPractice?.at ?? "") || 0, Date.parse(recentSimulation?.at ?? "") || 0);
  const recommendation = diagnosticIsLatest ? {
    href: lastDiagnostic.score < lastDiagnostic.total ? "/quiz/result/saved?review=errors" : "/simulados",
    text: diagnostic.status === "fulfilled" && diagnostic.value ? `Comece revisando ${diagnostic.value}. Confira as explicações do seu diagnóstico.` :
      lastDiagnostic.score < lastDiagnostic.total ? "Revise os erros do seu último diagnóstico." : "Você acertou tudo no diagnóstico. Experimente um simulado.",
    action: lastDiagnostic.score < lastDiagnostic.total ? "Revisar meus erros" : "Escolher simulado",
  } : recentSimulation && (!latestPractice || Date.parse(recentSimulation.at) >= Date.parse(latestPractice.at)) ? {
    href: `/simulados/${recentSimulation.id}`, text: `Confira a correção de ${recentSimulation.title} antes do próximo treino.`, action: "Revisar simulado",
  } : latestPractice ? {
    href: "/questoes", text: `Seu último assunto foi ${latestPractice.topic}. Volte às questões para continuar praticando.`, action: "Praticar questões",
  } : undefined;
  return <Dashboard summary={state.summary} activity={activity} recommendation={recommendation}/>;
}
