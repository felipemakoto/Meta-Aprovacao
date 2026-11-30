import { getVerifiedUser } from "@/lib/auth/user";
import { AuthBodyError, readAuthJson } from "@/lib/auth/request-body";
import { authHeaders, trustedAuthOrigin } from "@/lib/auth/signup-http";
import { studyEmailConfig } from "@/lib/data/study-email";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  const json = (value: unknown, status = 200) => Response.json(value, { status, headers: authHeaders });
  if (request.headers.get("sec-fetch-site") === "cross-site" ||
    !trustedAuthOrigin(request.headers.get("origin"), { secure: process.env.NODE_ENV === "production", origin: process.env.APP_ORIGIN })) {
    return json({ error: "forbidden" }, 403);
  }
  if (new URL(request.url).search) return json({ error: "invalid_input" }, 400);
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") return json({ error: "invalid_input" }, 415);
  try {
    const body = await readAuthJson(request, 64) as { enabled?: unknown } | null;
    if (!body || typeof body.enabled !== "boolean" || Object.keys(body).length !== 1) return json({ error: "invalid_input" }, 400);
    const user = await getVerifiedUser();
    if (!user?.email_confirmed_at) return json({ error: "login_required" }, 401);
    if (body.enabled && !studyEmailConfig()) return json({ error: "unavailable" }, 503);
    const { error } = await createAdminClient().rpc("set_study_email_reminder", { p_user_id: user.id, p_enabled: body.enabled })
      .abortSignal(AbortSignal.timeout(4000));
    if (error?.message === "reminder_window_closed") return json({ error: error.message }, 409);
    return error ? json({ error: "unavailable" }, 503) : json({ enabled: body.enabled });
  } catch (error) {
    return error instanceof AuthBodyError ? json({ error: error.message }, error.status) : json({ error: "unavailable" }, 503);
  }
}
