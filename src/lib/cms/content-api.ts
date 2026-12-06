import { can, type CmsRole } from "./permissions";
import { canEditContentItem, transitionContent, type ContentStatus, type WorkflowAction } from "./workflow";
import { validateCmsContent } from "./content-validation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requestIsSameOrigin } from "@/lib/site-origin";
import { revalidatePublicContent } from "./public-cache";
import type { SupabaseClient } from "@supabase/supabase-js";

const headers = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
const contentTypes = ["bulletin", "product"] as const;
const workflowActions: WorkflowAction[] = ["save_draft", "submit", "return_to_draft", "publish", "schedule_unpublish", "archive"];

export async function listCmsContent(role: CmsRole) {
  if (!can(role, "content:read")) return Response.json({ error: "Forbidden" }, { status: 403, headers });
  const client = await createSupabaseServerClient();
  if (!client) return Response.json({ error: "CMS database is not configured." }, { status: 503, headers });
  const { data, error } = await client.from("cms_content").select("*").in("content_type", [...contentTypes]).order("updated_at", { ascending: false }).limit(200);
  if (error) return Response.json({ error: "CMS content could not be loaded." }, { status: 503, headers });
  return Response.json({ content: data }, { headers });
}

export async function createCmsContent(request: Request, userId: string, role: CmsRole) {
  if (!can(role, "content:create")) return Response.json({ error: "Forbidden" }, { status: 403, headers });
  if (!requestIsSameOrigin(request)) return Response.json({ error: "Request origin is not allowed." }, { status: 403, headers });
  const parsed = await readContentBody(request);
  if (!parsed.ok) return parsed.response;
  const { contentType, ...content } = parsed.data;
  if (typeof content.category === "string") content.category = content.category.trim();
  if (!contentTypes.includes(contentType as (typeof contentTypes)[number])) return Response.json({ error: "Choose a valid content type." }, { status: 400, headers });
  if (content.category !== undefined && (typeof content.category !== "string" || content.category.length > 80)) return Response.json({ error: "Category must be at most 80 characters." }, { status: 400, headers });
  const errors = validateCmsContent(content);
  if (errors.length) return Response.json({ error: "Check the content fields.", fields: errors }, { status: 400, headers });
  const client = await createSupabaseServerClient();
  if (!client) return Response.json({ error: "CMS database is not configured." }, { status: 503, headers });
  const mediaAssetId = parsed.data.mediaAssetId;
  if (mediaAssetId !== undefined && mediaAssetId !== "" && (typeof mediaAssetId !== "string" || !await isPublishedImage(client, mediaAssetId))) return Response.json({ error: "Choose an approved published image." }, { status: 400, headers });
  const { data, error } = await client.from("cms_content").insert({
    content_type: contentType, title: content.title, slug: content.slug, summary: content.summary,
    content_data: { body: content.body, ...(typeof content.category === "string" && content.category ? { category: content.category } : {}), ...(typeof mediaAssetId === "string" && mediaAssetId ? { media_asset_id: mediaAssetId } : {}), ...(contentType === "product" ? { pinned: parsed.data.pinned === "true", spotlight: parsed.data.spotlight === "true" } : {}) }, status: "draft", created_by: userId, updated_by: userId,
  }).select("*").single();
  if (error) return Response.json({ error: error.code === "23505" ? "That content type and URL slug already exist." : "Content could not be saved." }, { status: error.code === "23505" ? 409 : 503, headers });
  return Response.json({ content: data }, { status: 201, headers });
}

export async function updateCmsContent(request: Request, userId: string, role: CmsRole, id: string) {
  if (!can(role, "content:edit")) return Response.json({ error: "Forbidden" }, { status: 403, headers });
  if (!requestIsSameOrigin(request)) return Response.json({ error: "Request origin is not allowed." }, { status: 403, headers });
  const parsed = await readContentBody(request);
  if (!parsed.ok) return parsed.response;
  const client = await createSupabaseServerClient();
  if (!client) return Response.json({ error: "CMS database is not configured." }, { status: 503, headers });
  const { data: current, error: loadError } = await client.from("cms_content").select("id,status,publish_at,content_type,created_by").eq("id", id).maybeSingle();
  if (loadError || !current) return Response.json({ error: "Content was not found." }, { status: 404, headers });
  if (!contentTypes.includes(current.content_type as (typeof contentTypes)[number])) return Response.json({ error: "Services are managed as static website content." }, { status: 409, headers });
  const status = current.status as ContentStatus;
  if (!canEditContentItem(role, userId, current.created_by, status)) return Response.json({ error: "Your role cannot edit this content item." }, { status: 403, headers });
  let nextStatus: ContentStatus = status;
  if (parsed.data.action) {
    if (typeof parsed.data.action !== "string" || !workflowActions.includes(parsed.data.action as WorkflowAction)) return Response.json({ error: "Choose a valid workflow action." }, { status: 400, headers });
    try { nextStatus = transitionContent(status, parsed.data.action as WorkflowAction, role); }
    catch { return Response.json({ error: "Your role cannot perform that workflow action." }, { status: 403, headers }); }
  }
  const update: Record<string, unknown> = { updated_by: userId };
  if (parsed.data.action) update.status = nextStatus;
  if (parsed.data.title !== undefined || parsed.data.slug !== undefined || parsed.data.summary !== undefined || parsed.data.body !== undefined || parsed.data.category !== undefined || parsed.data.mediaAssetId !== undefined || parsed.data.pinned !== undefined || parsed.data.spotlight !== undefined) {
    if (!can(role, "content:edit")) return Response.json({ error: "Forbidden" }, { status: 403, headers });
    const { data: previous, error } = await client.from("cms_content").select("title,slug,summary,content_data").eq("id", id).single();
    if (error) return Response.json({ error: "Content could not be loaded." }, { status: 503, headers });
    const content = {
      title: typeof parsed.data.title === "string" ? parsed.data.title : previous.title,
      slug: typeof parsed.data.slug === "string" ? parsed.data.slug : previous.slug,
      summary: typeof parsed.data.summary === "string" ? parsed.data.summary : previous.summary,
      body: typeof parsed.data.body === "string" ? parsed.data.body : previous.content_data.body,
    };
    const errors = validateCmsContent(content);
    if (errors.length) return Response.json({ error: "Check the content fields.", fields: errors }, { status: 400, headers });
    update.title = content.title;
    update.slug = content.slug;
    update.summary = content.summary;
    const category = typeof parsed.data.category === "string" ? parsed.data.category.trim() : parsed.data.category;
    if (category !== undefined && (typeof category !== "string" || category.length > 80)) return Response.json({ error: "Category must be at most 80 characters." }, { status: 400, headers });
    const mediaAssetId = parsed.data.mediaAssetId;
    if (mediaAssetId !== undefined && mediaAssetId !== "" && (typeof mediaAssetId !== "string" || !await isPublishedImage(client, mediaAssetId))) return Response.json({ error: "Choose an approved published image." }, { status: 400, headers });
    update.content_data = { ...previous.content_data, body: content.body, ...(typeof category === "string" ? { category } : {}), ...(mediaAssetId === "" ? { media_asset_id: null } : typeof mediaAssetId === "string" ? { media_asset_id: mediaAssetId } : {}), ...(current.content_type === "product" ? { pinned: parsed.data.pinned === "true", spotlight: parsed.data.spotlight === "true" } : {}) };
  }
  if (parsed.data.action === "publish") {
    const publishAt = parsed.data.publishAt;
    if (publishAt !== undefined && (typeof publishAt !== "string" || !Number.isFinite(Date.parse(publishAt)) || Date.parse(publishAt) < Date.now())) return Response.json({ error: "Scheduled publication time must be in the future." }, { status: 400, headers });
    update.publish_at = typeof publishAt === "string" ? publishAt : new Date().toISOString();
    update.unpublish_at = null;
  }
  if (parsed.data.action === "schedule_unpublish") {
    const unpublishAt = parsed.data.unpublishAt;
    if (typeof unpublishAt !== "string" || !Number.isFinite(Date.parse(unpublishAt)) || Date.parse(unpublishAt) <= Date.now()) return Response.json({ error: "Choose a future unpublish time." }, { status: 400, headers });
    if (current.publish_at && Date.parse(unpublishAt) <= Date.parse(current.publish_at)) return Response.json({ error: "Unpublish time must be after publish time." }, { status: 400, headers });
    update.unpublish_at = unpublishAt;
  }
  if (parsed.data.action === "archive") {
    update.unpublish_at = current.publish_at && Date.parse(current.publish_at) >= Date.now() ? new Date(Date.parse(current.publish_at) + 1).toISOString() : new Date().toISOString();
  }
  if (nextStatus === "draft" && status !== "draft") { update.publish_at = null; update.unpublish_at = null; }
  const { data, error } = await client.from("cms_content").update(update).eq("id", id).eq("status", status).select("*").maybeSingle();
  if (error) return Response.json({ error: error.code === "23505" ? "That content type and URL slug already exist." : "Content could not be updated." }, { status: error.code === "23505" ? 409 : 503, headers });
  if (!data) return Response.json({ error: "Content changed during this request. Refresh and try again." }, { status: 409, headers });
  revalidatePublicContent(current.content_type as "product" | "bulletin");
  return Response.json({ content: data }, { headers });
}

export async function deleteCmsContent(request: Request, role: CmsRole, id: string) {
  if (!can(role, "content:delete")) return Response.json({ error: "Forbidden" }, { status: 403, headers });
  if (!requestIsSameOrigin(request)) return Response.json({ error: "Request origin is not allowed." }, { status: 403, headers });
  const client = await createSupabaseServerClient();
  if (!client) return Response.json({ error: "CMS database is not configured." }, { status: 503, headers });
  const { data: current, error: loadError } = await client.from("cms_content").select("content_type").eq("id", id).maybeSingle();
  if (loadError || !current) return Response.json({ error: "Content was not found." }, { status: 404, headers });
  if (!contentTypes.includes(current.content_type as (typeof contentTypes)[number])) return Response.json({ error: "Services are managed as static website content." }, { status: 409, headers });
  const { error } = await client.from("cms_content").delete().eq("id", id);
  if (error) return Response.json({ error: "Content could not be deleted." }, { status: 503, headers });
  revalidatePublicContent(current.content_type as "product" | "bulletin");
  return Response.json({ ok: true }, { headers });
}

async function isPublishedImage(client: SupabaseClient, id: string): Promise<boolean> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return false;
  const { data, error } = await client.from("cms_media_assets").select("id").eq("id", id).eq("status", "published").like("mime_type", "image/%").maybeSingle();
  return !error && Boolean(data);
}

async function readContentBody(request: Request): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false; response: Response }> {
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") return { ok: false, response: Response.json({ error: "Request body must use JSON." }, { status: 415, headers }) };
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > 60_000) return { ok: false, response: Response.json({ error: "Request is too large." }, { status: 413, headers }) };
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > 60_000) return { ok: false, response: Response.json({ error: "Request is too large." }, { status: 413, headers }) };
    const data = JSON.parse(raw);
    if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Invalid body");
    return { ok: true, data };
  } catch { return { ok: false, response: Response.json({ error: "Request body must be a valid JSON object." }, { status: 400, headers }) }; }
}
