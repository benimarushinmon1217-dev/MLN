import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const noStore = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return Response.json({ error: "Media not found." }, { status: 404, headers: noStore });
  const client = createSupabaseAdminClient();
  if (!client) return Response.json({ error: "Media service is not configured." }, { status: 503, headers: noStore });
  const { data: asset, error } = await client.from("cms_media_assets").select("storage_path,mime_type,status").eq("id", id).maybeSingle();
  if (error || !asset || asset.status !== "published") return Response.json({ error: "Media not found." }, { status: 404, headers: noStore });
  const { data, error: signedError } = await client.storage.from("mln-public-content").createSignedUrl(asset.storage_path, 60, { download: asset.mime_type === "application/pdf" });
  if (signedError || !data) return Response.json({ error: "Media is unavailable." }, { status: 503, headers: noStore });
  return new Response(null, { status: 302, headers: { Location: data.signedUrl, "Cache-Control": "private, no-store, max-age=0", "Referrer-Policy": "no-referrer", "X-Content-Type-Options": "nosniff" } });
}
