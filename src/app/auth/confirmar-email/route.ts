import { NextRequest, NextResponse } from "next/server";
import { authHeaders, trustedAuthOrigin } from "@/lib/auth/signup-http";
import { getVerifiedUser } from "@/lib/auth/user";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const local = request.headers.get("host");
  const origin = trustedAuthOrigin(process.env.APP_ORIGIN ?? (local ? `http://${local}` : request.nextUrl.origin), {
    origin: process.env.APP_ORIGIN, secure: process.env.NODE_ENV === "production",
  });
  if (!origin) return NextResponse.json({ error: "auth_unavailable" }, { status: 503, headers: authHeaders });

  const params = request.nextUrl.searchParams;
  const codes = params.getAll("code");
  let status = "link-invalido";
  try {
    if (!params.has("error") && !params.has("error_code")) {
      const client = await createClient();
      if (codes.length === 1 && /^[a-zA-Z0-9_-]{16,512}$/.test(codes[0])) {
        const result = await client.auth.exchangeCodeForSession(codes[0]);
        if (!result.error && result.data.user?.email_confirmed_at) status = "atualizado";
      } else if (codes.length === 0 && params.has("message")) {
        // The first link in a two-address confirmation returns a message instead of a code.
        if ((await getVerifiedUser(client))?.new_email) status = "pendente";
      }
    }
  } catch {
    // The destination can still show the account's current address and recovery instructions.
  }
  return NextResponse.redirect(new URL(`/configuracoes?email=${status}`, origin), { status: 303, headers: authHeaders });
}
