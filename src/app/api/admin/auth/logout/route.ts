import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requestIsSameOrigin } from "@/lib/site-origin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!requestIsSameOrigin(request)) return Response.json({ error: "Request origin is not allowed." }, { status: 403, headers: { "Cache-Control": "no-store" } });
  const client = await createSupabaseServerClient();
  if (!client) return Response.json({ error: "Sign-out is unavailable." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  const { error } = await client.auth.signOut();
  if (error) return Response.json({ error: "Sign-out could not be completed." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
