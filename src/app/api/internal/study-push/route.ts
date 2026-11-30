import { createHash, timingSafeEqual } from "node:crypto";
import { sendNotification } from "web-push";
import { studyPushConfig } from "@/lib/data/study-push";
import { pushSubscription } from "@/lib/pwa/study-push";
import { createAdminClient } from "@/lib/supabase/admin";

export const maxDuration = 60;
const digest = (value: string) => createHash("sha256").update(value).digest();

export async function POST(request: Request) {
  const json = (value: unknown, status = 200) => Response.json(value, { status, headers: { "Cache-Control": "private, no-store" } });
  const config = studyPushConfig();
  if (!config) return json({ error: "unavailable" }, 503);
  if (!timingSafeEqual(digest(request.headers.get("authorization") ?? ""), digest(`Bearer ${config.jobSecret}`))) {
    return json({ error: "unauthorized" }, 401);
  }
  try {
    const db = createAdminClient();
    const { data, error } = await db.rpc("reserve_study_streak_push").abortSignal(AbortSignal.timeout(5000));
    if (error || !Array.isArray(data)) throw Error("study_push_queue_unavailable");
    const outcomes = await Promise.allSettled(data.map(async ({ user_id, study_day }) => {
      const device = await db.rpc("read_study_streak_push_device", { p_user_id: user_id, p_study_day: study_day }).abortSignal(AbortSignal.timeout(4000));
      if (device.error) throw Error("study_push_device_unavailable");
      const subscription = pushSubscription(device.data);
      if (!subscription) return false;
      try {
        await sendNotification(subscription, JSON.stringify({ kind: "study-streak" }), {
          TTL: 3600, urgency: "normal", topic: "study-streak", timeout: 8000,
          vapidDetails: { subject: config.subject, publicKey: config.publicKey, privateKey: config.privateKey },
        });
        return true;
      } catch (error) {
        const status = (error as { statusCode?: unknown })?.statusCode;
        if (status !== 404 && status !== 410) throw error;
        const removal = await db.rpc("study_push_device", { p_user_id: user_id, p_endpoint: subscription.endpoint, p_action: "disable" })
          .abortSignal(AbortSignal.timeout(4000));
        if (removal.error) throw Error("study_push_device_cleanup_unavailable");
        return false;
      }
    }));
    return json({
      reserved: data.length,
      sent: outcomes.filter(outcome => outcome.status === "fulfilled" && outcome.value).length,
      failed: outcomes.filter(outcome => outcome.status === "rejected").length,
    });
  } catch {
    return json({ error: "unavailable" }, 503);
  }
}
