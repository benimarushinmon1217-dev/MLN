import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCmsAuthRedirectOrigin, requestIsSameOrigin } from "@/lib/site-origin";
import { mapCmsAuthLoginError } from "@/lib/cms/auth-login-error";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!requestIsSameOrigin(request)) return Response.json({ error: "Request origin is not allowed." }, { status: 403, headers: { "Cache-Control": "no-store" } });
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") return Response.json({ error: "Request body must use JSON." }, { status: 415 });
  let email: unknown;
  try { email = (await request.json() as { email?: unknown }).email; } catch { return Response.json({ error: "Enter a valid staff email." }, { status: 400 }); }
  if (typeof email !== "string" || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return Response.json({ error: "Enter a valid staff email." }, { status: 400 });
  const client = await createSupabaseServerClient();
  if (!client) return Response.json({ error: "Staff sign-in is not configured." }, { status: 503 });
  const siteOrigin = getCmsAuthRedirectOrigin() ?? (process.env.NODE_ENV !== "production" ? new URL(request.url).origin : null);
  if (!siteOrigin) return Response.json({ error: "The MLN website address is not configured." }, { status: 503 });
  const redirectTo = new URL("/api/admin/auth/callback", siteOrigin).toString();
  const { error } = await client.auth.signInWithOtp({ email: email.trim().toLowerCase(), options: { shouldCreateUser: false, emailRedirectTo: redirectTo } });
  if (error) {
    const mapped = mapCmsAuthLoginError(error.code);
    return Response.json({ error: mapped.error }, { status: mapped.status, headers: { "Cache-Control": "no-store" } });
  }
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
