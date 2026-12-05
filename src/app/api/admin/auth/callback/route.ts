import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCmsAuthRedirectOrigin } from "@/lib/site-origin";
import { createCmsAuthCallbackDestination, exchangeCmsAuthCode } from "@/lib/cms/auth-callback";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const siteOrigin = getCmsAuthRedirectOrigin() ?? (process.env.NODE_ENV !== "production" ? url.origin : null);
  if (!siteOrigin) return Response.json({ error: "The MLN website address is not configured." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  const code = url.searchParams.get("code");
  if (!code) {
    return NextResponse.redirect(createCmsAuthCallbackDestination(siteOrigin, "failed"));
  }
  const client = await createSupabaseServerClient();
  if (!client) {
    return NextResponse.redirect(createCmsAuthCallbackDestination(siteOrigin, "unavailable"));
  }
  const succeeded = await exchangeCmsAuthCode(client, code);
  const destination = createCmsAuthCallbackDestination(siteOrigin, succeeded ? undefined : "failed");
  return NextResponse.redirect(destination);
}
