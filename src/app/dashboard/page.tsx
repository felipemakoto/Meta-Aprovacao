import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getVerifiedUser } from "@/lib/auth/user";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadDashboard } from "@/lib/quiz/dashboard-contract";
import Dashboard from "./dashboard";
import { readStudyRoutine, statistics } from "@/lib/data/statistics";
import { readDiagnosticFocus } from "@/lib/data/quiz-results";
import { recoveryAvailable } from "@/lib/quiz/study-focus";
import RecentPremiumActivation from "../premium/recent-premium-activation";
import { readStudyEmailReminder } from "@/lib/data/study-email";
import { studyPushConfig } from "@/lib/data/study-push";
import { readSubscriptionAccess } from "@/lib/data/subscriptions";
import { parseSubscriptionAccess } from "@/lib/subscriptions/contract";

export const dynamic = "force-dynamic";
export const metadata = { title: "Estudos | Meta Aprovação", robots: { index: false, follow: false } };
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
  const [activity, focus, routine, emailReminder, access] = await Promise.all([
    statistics(user, "all").catch(() => null),
    state.summary.latest ? readDiagnosticFocus(user).catch(() => null) : null,
    readStudyRoutine(user).catch(() => null),
    state.summary.latest ? readStudyEmailReminder(user).catch(() => null) : null,
    readSubscriptionAccess(user).then(parseSubscriptionAccess).catch(() => null),
  ]);
  const recovery = !!focus && recoveryAvailable(focus.completedAt, new Date());
  return <Dashboard summary={state.summary} activity={activity} focusTopic={focus?.topic} recovery={recovery} routine={routine} emailReminder={emailReminder} pushAvailable={!!studyPushConfig()}
    plan={access ? (access.hasPremium ? "premium" : "normal") : "unknown"}
    activation={<Suspense fallback={null}><RecentPremiumActivation userId={user} /></Suspense>} />;
}
