import "server-only";
import { createAdminClient } from "../supabase/admin";

export function studyEmailConfig() {
  const apiKey = process.env.STUDY_EMAIL_RESEND_API_KEY;
  const from = process.env.STUDY_EMAIL_FROM;
  const jobSecret = process.env.STUDY_EMAIL_JOB_SECRET;
  const appOrigin = process.env.APP_ORIGIN;
  if (!apiKey || !from || !jobSecret || jobSecret.length < 32 || !appOrigin) return null;
  try {
    const url = new URL(appOrigin);
    return url.protocol === "https:" && url.origin === appOrigin ? { apiKey, from, jobSecret, origin: url.origin } : null;
  } catch {
    return null;
  }
}

export async function readStudyEmailReminder(userId: string) {
  const { data, error } = await createAdminClient().rpc("read_study_email_reminder", { p_user_id: userId })
    .abortSignal(AbortSignal.timeout(4000));
  if (error || typeof data?.enabled !== "boolean" || typeof data?.eligible !== "boolean") throw Error("study_email_unavailable");
  return { enabled: data.enabled, available: data.eligible && studyEmailConfig() !== null };
}
