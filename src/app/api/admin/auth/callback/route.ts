import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCmsAuthRedirectOrigin } from "@/lib/site-origin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const siteOrigin = getCmsAuthRedirectOrigin() ?? (process.env.NODE_ENV !== "production" ? url.origin : null);
  if (!siteOrigin) return Response.json({ error: "The MLN website address is not configured." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  const code = url.searchParams.get("code");
  const destination = new URL("/admin", siteOrigin);
  if (!code) {
    destination.searchParams.set("auth", "failed");
    return NextResponse.redirect(destination);
  }
  const client = await createSupabaseServerClient();
  if (!client) {
    destination.searchParams.set("auth", "unavailable");
    return NextResponse.redirect(destination);
  }
  const { error } = await client.auth.exchangeCodeForSession(code);
  if (error) destination.searchParams.set("auth", "failed");
  return NextResponse.redirect(destination);
}
