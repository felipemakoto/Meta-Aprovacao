import { authHeaders, trustedAuthOrigin } from "@/lib/auth/signup-http";
import { parseRecoveryEmail } from "@/lib/auth/recovery-contract";
import { AuthBodyError, readAuthJson } from "@/lib/auth/request-body";
import { getVerifiedUser } from "@/lib/auth/user";
import { reserveAccountUpdate } from "@/lib/data/account";
import { createClient } from "@/lib/supabase/server";

const json = (body: unknown, status: number) => Response.json(body, { status, headers: authHeaders });

export async function POST(request: Request) {
  const origin = trustedAuthOrigin(request.headers.get("origin"), {
    origin: process.env.APP_ORIGIN, secure: process.env.NODE_ENV === "production",
  });
  if (!origin || request.headers.get("sec-fetch-site") === "cross-site") return json({ error: "invalid_origin" }, 403);
  if (new URL(request.url).search) return json({ error: "invalid_input" }, 400);
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") return json({ error: "invalid_input" }, 415);

  try {
    const email = parseRecoveryEmail(await readAuthJson(request, 1024));
    if (!email) return json({ error: "invalid_input" }, 400);

    const client = await createClient();
    const user = await getVerifiedUser(client);
    if (!user?.email_confirmed_at) return json({ error: "login_required" }, 401);
    if (email.toLowerCase() === user.email?.toLowerCase()) return json({ error: "same_email" }, 400);

    await reserveAccountUpdate(user.id);
    const { data, error } = await client.auth.updateUser({ email }, {
      emailRedirectTo: `${origin}/auth/confirmar-email`,
    });
    if (error) {
      if (error.status === 429) return json({ error: "rate_limited" }, 429);
      if (["email_address_invalid", "validation_failed"].includes(error.code ?? "")) return json({ error: "invalid_input" }, 400);
      return json({ error: "email_change_unavailable" }, 422);
    }
    const updated = data.user.email?.toLowerCase() === email.toLowerCase() && !data.user.new_email;
    return json({ status: updated ? "updated" : "check_email" }, updated ? 200 : 202);
  } catch (error) {
    if (error instanceof AuthBodyError) return json({ error: error.message }, error.status);
    if (error instanceof Error && error.message === "rate_limited") return json({ error: "rate_limited" }, 429);
    return json({ error: "email_change_unavailable" }, 503);
  }
}
