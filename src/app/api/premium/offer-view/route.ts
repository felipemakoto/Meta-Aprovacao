import { getVerifiedUser } from "@/lib/auth/user";
import { authHeaders, trustedAuthOrigin } from "@/lib/auth/signup-http";
import { AuthBodyError, readAuthJson } from "@/lib/auth/request-body";
import { createAdminClient } from "@/lib/supabase/admin";
import { offerSource } from "@/lib/subscriptions/offer-source";

export async function POST(request: Request) {
  const response = (status: number) => new Response(null, { status, headers: authHeaders });
  if (request.headers.get("sec-fetch-site") === "cross-site" ||
    !trustedAuthOrigin(request.headers.get("origin"), { secure: process.env.NODE_ENV === "production", origin: process.env.APP_ORIGIN })) {
    return response(403);
  }
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") return response(415);
  try {
    const body = await readAuthJson(request, 128) as { source?: unknown } | null;
    const source = offerSource(body?.source);
    if (!source) return response(400);
    const user = await getVerifiedUser();
    if (!user?.email_confirmed_at) return response(401);
    const { error } = await createAdminClient().rpc("record_premium_offer_view", { p_user_id: user.id, p_source: source });
    return response(error ? 503 : 204);
  } catch (error) {
    return response(error instanceof AuthBodyError ? error.status : 503);
  }
}
