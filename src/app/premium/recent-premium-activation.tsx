import { createAdminClient } from "@/lib/supabase/admin";
import { PaidPremiumActivation } from "./premium-activation";

export default async function RecentPremiumActivation({ userId, inWorkspace = false }: { userId: string; inWorkspace?: boolean }) {
  let confirmedAt: string;
  try {
    const { data, error } = await createAdminClient()
      .rpc("read_recent_premium_activation", { p_user_id: userId }).abortSignal(AbortSignal.timeout(4000));
    if (error || typeof data !== "string" || !Number.isFinite(Date.parse(data))) return null;
    confirmedAt = data;
  } catch {
    return null;
  }
  return <PaidPremiumActivation key={confirmedAt} confirmedAt={confirmedAt} inWorkspace={inWorkspace} />;
}
