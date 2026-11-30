import { getVerifiedUser } from "@/lib/auth/user";
import { AuthBodyError, readAuthJson } from "@/lib/auth/request-body";
import { authHeaders, trustedAuthOrigin } from "@/lib/auth/signup-http";
import { studyPushConfig } from "@/lib/data/study-push";
import { pushEndpoint, pushSubscription } from "@/lib/pwa/study-push";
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
    const body = await readAuthJson(request, 4096) as { action?: unknown; subscription?: unknown; endpoint?: unknown } | null;
    const action = body?.action;
    if (!body || (action !== "enable" && action !== "disable" && action !== "status") || Object.keys(body).length !== 2) return json({ error: "invalid_input" }, 400);
    const subscription = action === "enable" ? pushSubscription(body.subscription) : null;
    const endpoint = action === "enable" ? subscription?.endpoint : pushEndpoint(body.endpoint);
    if (!endpoint) return json({ error: "invalid_input" }, 400);
    const user = await getVerifiedUser();
    if (!user?.email_confirmed_at) return json({ error: "login_required" }, 401);
    if (action === "enable" && !studyPushConfig()) return json({ error: "unavailable" }, 503);
    const { data, error } = await createAdminClient().rpc("study_push_device", {
      p_user_id: user.id, p_endpoint: endpoint, p_action: action,
      p_p256dh: subscription?.keys.p256dh ?? null, p_auth_key: subscription?.keys.auth ?? null,
    }).abortSignal(AbortSignal.timeout(4000));
    if (error || typeof data !== "boolean") return json({ error: "unavailable" }, 503);
    if (action === "enable" && !data) return json({ error: "subscription_conflict" }, 409);
    return json({ enabled: data });
  } catch (error) {
    return error instanceof AuthBodyError ? json({ error: error.message }, error.status) : json({ error: "unavailable" }, 503);
  }
}
