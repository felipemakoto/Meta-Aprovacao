import { getVerifiedUser } from "@/lib/auth/user";
import { authHeaders, trustedAuthOrigin } from "@/lib/auth/signup-http";
import { AuthBodyError, readAuthJson } from "@/lib/auth/request-body";
import { isRetentionEvent } from "@/lib/retention-events";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  const reply = (status: number) => new Response(null, { status, headers: authHeaders });
  if (request.headers.get("sec-fetch-site") === "cross-site" ||
      !trustedAuthOrigin(request.headers.get("origin"), { secure: process.env.NODE_ENV === "production", origin: process.env.APP_ORIGIN })) {
    return reply(403);
  }
  if (new URL(request.url).search) return reply(400);
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") return reply(415);
  try {
    const body = await readAuthJson(request, 96) as { event?: unknown } | null;
    if (!body || !isRetentionEvent(body.event) || Object.keys(body).length !== 1) return reply(400);
    const user = await getVerifiedUser();
    if (!user?.email_confirmed_at) return reply(401);
    const { error } = await createAdminClient().rpc("record_retention_event", { p_user_id: user.id, p_event: body.event })
      .abortSignal(AbortSignal.timeout(4000));
    return reply(error ? 503 : 204);
  } catch (error) {
    return reply(error instanceof AuthBodyError ? error.status : 503);
  }
}
