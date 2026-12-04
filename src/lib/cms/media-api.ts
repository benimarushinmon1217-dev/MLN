import { can, type CmsRole } from "./permissions";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { requestIsSameOrigin } from "@/lib/site-origin";
import { revalidatePublicContent } from "./public-cache";

const headers = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
const bucket = "mln-public-content";

export async function listCmsMedia(role: CmsRole) {
  if (!can(role, "media:manage")) return Response.json({ error: "Forbidden" }, { status: 403, headers });
  const client = await createSupabaseServerClient();
  if (!client) return Response.json({ error: "CMS storage is not configured." }, { status: 503, headers });
  const { data, error } = await client.from("cms_media_assets").select("id,original_name,mime_type,byte_size,alt_text,caption,rights_note,status,created_at,uploaded_by").order("created_at", { ascending: false }).limit(100);
  if (error) return Response.json({ error: "Media library could not be loaded." }, { status: 503, headers });
  return Response.json({ media: data }, { headers });
}

export async function updateCmsMedia(request: Request, userId: string, role: CmsRole, id: string) {
  if (!can(role, "content:publish")) return Response.json({ error: "Forbidden" }, { status: 403, headers });
  if (!requestIsSameOrigin(request)) return Response.json({ error: "Request origin is not allowed." }, { status: 403, headers });
  let input: { status?: unknown };
  try { input = await request.json() as typeof input; } catch { return Response.json({ error: "Provide valid JSON." }, { status: 400, headers }); }
  if (input.status !== "published" && input.status !== "archived") return Response.json({ error: "Choose a valid media status." }, { status: 400, headers });
  const client = await createSupabaseServerClient();
  if (!client) return Response.json({ error: "CMS storage is not configured." }, { status: 503, headers });
  const { data, error } = await client.from("cms_media_assets").update({ status: input.status, updated_by: userId }).eq("id", id).select("id,status").maybeSingle();
  if (error || !data) return Response.json({ error: "Media asset could not be updated." }, { status: error?.code === "42501" ? 403 : 404, headers });
  revalidatePublicContent();
  return Response.json({ media: data }, { headers });
}

export async function deleteCmsMedia(request: Request, role: CmsRole, id: string) {
  if (role !== "super_admin") return Response.json({ error: "Only the Super Administrator can permanently delete media." }, { status: 403, headers });
  if (!requestIsSameOrigin(request)) return Response.json({ error: "Request origin is not allowed." }, { status: 403, headers });
  const admin = createSupabaseAdminClient();
  if (!admin) return Response.json({ error: "CMS storage is not configured." }, { status: 503, headers });
  const { data: asset, error: loadError } = await admin.from("cms_media_assets").select("id,storage_path").eq("id", id).maybeSingle();
  if (loadError) return Response.json({ error: "Media asset could not be loaded." }, { status: 503, headers });
  if (!asset) return Response.json({ error: "Media asset was not found." }, { status: 404, headers });
  const { data: linked, error: linkError } = await admin.from("cms_content").select("id").contains("content_data", { media_asset_id: id }).limit(1).maybeSingle();
  if (linkError) return Response.json({ error: "Media references could not be checked." }, { status: 503, headers });
  if (linked) return Response.json({ error: "This media is attached to content. Remove it from that content before deleting it." }, { status: 409, headers });
  const { error: storageError } = await admin.storage.from(bucket).remove([asset.storage_path]);
  if (storageError) return Response.json({ error: "The stored file could not be removed; the library record was kept." }, { status: 503, headers });
  const { error: deleteError } = await admin.from("cms_media_assets").delete().eq("id", id);
  if (deleteError) return Response.json({ error: "The file was removed, but its library record could not be deleted." }, { status: 503, headers });
  return Response.json({ ok: true }, { headers });
}
