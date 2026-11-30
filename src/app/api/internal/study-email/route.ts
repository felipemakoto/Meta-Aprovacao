import { createHash, timingSafeEqual } from "node:crypto";
import { studyEmailConfig } from "@/lib/data/study-email";
import { sendStudyEmail } from "@/lib/account/study-email";
import { createAdminClient } from "@/lib/supabase/admin";

export const maxDuration = 60;

const digest = (value: string) => createHash("sha256").update(value).digest();

export async function POST(request: Request) {
  const json = (value: unknown, status = 200) => Response.json(value, { status, headers: { "Cache-Control": "private, no-store" } });
  const config = studyEmailConfig();
  if (!config) return json({ error: "unavailable" }, 503);
  const authorization = request.headers.get("authorization") ?? "";
  if (!timingSafeEqual(digest(authorization), digest(`Bearer ${config.jobSecret}`))) return json({ error: "unauthorized" }, 401);
  try {
    const db = createAdminClient();
    const { data, error } = await db.rpc("reserve_study_email_reminders").abortSignal(AbortSignal.timeout(5000));
    if (error || !Array.isArray(data)) throw Error("study_email_queue_unavailable");

    // Provider rate limits favor a small batch. Start two deliveries at a time.
    const outcomes: PromiseSettledResult<boolean | null>[] = [];
    for (let offset = 0; offset < data.length; offset += 2) {
      const batch = data.slice(offset, offset + 2).map(async ({ user_id, day, lease_id }) => {
        const args = { p_user_id: user_id, p_day: day, p_lease_id: lease_id };
        const recipient = await db.rpc("read_study_email_recipient", args).abortSignal(AbortSignal.timeout(4000));
        if (recipient.error) throw Error("study_email_recipient_unavailable");
        if (typeof recipient.data !== "string" || !recipient.data) return null;
        const sent = await sendStudyEmail(config, user_id, day, recipient.data);
        const finish = await db.rpc("finish_study_email_reminder", { ...args, p_sent: sent }).abortSignal(AbortSignal.timeout(4000));
        if (finish.error) throw Error("study_email_finish_unavailable");
        return sent;
      });
      outcomes.push(...await Promise.allSettled(batch));
    }
    return json({
      reserved: data.length,
      sent: outcomes.filter(outcome => outcome.status === "fulfilled" && outcome.value === true).length,
      retry: outcomes.filter(outcome => outcome.status === "rejected").length,
    });
  } catch {
    return json({ error: "unavailable" }, 503);
  }
}
