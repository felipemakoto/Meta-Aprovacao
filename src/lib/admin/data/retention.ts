import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { assertCan } from "../rbac";
import type { AdminRole } from "../types";
import { toRetentionReport } from "../retention-contract";

export async function readAdminRetention(role: AdminRole, days: 7 | 30 | 90) {
  assertCan(role, "dashboard:view");
  try {
    const db = createAdminClient();
    const now = new Date();
    const from = new Date(now.getTime() - days * 86400000);
    const [cohorts, offer, openings] = await Promise.all([
      db.rpc("read_retention_funnel", { p_days: days }).abortSignal(AbortSignal.timeout(5000)),
      db.rpc("read_premium_offer_funnel", { p_from: from.toISOString(), p_until: now.toISOString() }).abortSignal(AbortSignal.timeout(5000)),
      db.rpc("read_checkout_openings", { p_days: days }).abortSignal(AbortSignal.timeout(5000)).then(result => result.data, () => null),
    ]);
    return cohorts.error || offer.error ? null : toRetentionReport(cohorts.data, offer.data, openings);
  } catch {
    return null;
  }
}
