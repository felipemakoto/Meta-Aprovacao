import { getVerifiedUser } from "@/lib/auth/user";
import { AuthBodyError, readAuthJson } from "@/lib/auth/request-body";
import { authHeaders, trustedAuthOrigin } from "@/lib/auth/signup-http";
import { isRewardDate } from "@/lib/quiz/study-routine";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  const json = (data: unknown, status = 200) => Response.json(data, { status, headers: authHeaders });
  if (request.headers.get("sec-fetch-site") === "cross-site" ||
    !trustedAuthOrigin(request.headers.get("origin"), { secure: process.env.NODE_ENV === "production", origin: process.env.APP_ORIGIN })) {
    return json({ error: "forbidden" }, 403);
  }
  if (new URL(request.url).search) return json({ error: "invalid_input" }, 400);
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") return json({ error: "invalid_input" }, 415);
  try {
    const body = await readAuthJson(request, 64);
    if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).length !== 0) {
      return json({ error: "invalid_input" }, 400);
    }
    const user = await getVerifiedUser();
    if (!user?.email_confirmed_at) return json({ error: "login_required" }, 401);
    const { data, error } = await createAdminClient()
      .rpc("claim_study_streak_reward", { p_user_id: user.id }).abortSignal(AbortSignal.timeout(5000));
    if (error?.message === "streak_required" || error?.message === "premium_active") {
      return json({ error: error.message }, 409);
    }
    if (error || !isRewardDate(data)) return json({ error: "unavailable" }, 503);
    return json({ rewardUntil: data });
  } catch (error) {
    return error instanceof AuthBodyError ? json({ error: error.message }, error.status) : json({ error: "unavailable" }, 503);
  }
}
