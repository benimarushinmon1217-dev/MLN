import "server-only";

import { createClient } from "@supabase/supabase-js";
import type { BulletinEntry, ContentImage, Product, Service } from "@/types/content";
import { isAllowedSupabaseUrl } from "@/lib/supabase/url";
import { isPublicCmsContent } from "@/lib/cms/public-visibility";

type CmsRow = {
  content_type: string;
  slug: string;
  title: string;
  summary: string;
  content_data: { body?: unknown; category?: unknown; media_asset_id?: unknown; pinned?: unknown; spotlight?: unknown };
  publish_at: string | null;
  unpublish_at: string | null;
  status: string;
};

let client: ReturnType<typeof createClient> | null = null;

async function getPublished(type: "product" | "bulletin"): Promise<CmsRow[] | null> {
  if (process.env.MLN_PUBLIC_CMS_ENABLED !== "true") return null;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key || !isAllowedSupabaseUrl(url)) return [];
  if (!client) client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  const { data, error } = await client.from("cms_content").select("content_type,slug,title,summary,content_data,status,publish_at,unpublish_at")
    .eq("content_type", type).eq("status", "published").order("publish_at", { ascending: false }).limit(100);
  if (error || !data) return [];
  const now = Date.now();
  return (data as unknown as CmsRow[]).filter((row) => isPublicCmsContent(row, now));
}

async function getPublishedImages(rows: CmsRow[]): Promise<Map<string, ContentImage>> {
  const ids = [...new Set(rows.map((row) => row.content_data?.media_asset_id).filter((id): id is string => typeof id === "string" && /^[0-9a-f-]{36}$/i.test(id)))];
  if (!ids.length) return new Map();
  if (!client) return new Map();
  const { data, error } = await client.from("cms_media_assets").select("id,alt_text,mime_type,status").in("id", ids).eq("status", "published").like("mime_type", "image/%");
  if (error || !data) return new Map();
  const assets = data as unknown as Array<{ id: string; alt_text: string }>;
  const images = new Map<string, ContentImage>();
  for (const asset of assets) images.set(asset.id, { src: `/api/media/${asset.id}`, alt: asset.alt_text });
  return images;
}

function bodyOf(row: CmsRow): string | undefined {
  return typeof row.content_data?.body === "string" ? row.content_data.body : undefined;
}

function categoryOf(row: CmsRow): string | undefined {
  return typeof row.content_data?.category === "string" ? row.content_data.category : undefined;
}

export async function getPublicProducts(fallback: Product[]): Promise<Product[]> {
  const rows = await getPublished("product");
  if (rows === null) return fallback;
  const images = await getPublishedImages(rows);
  const bySlug = new Map(fallback.map((product) => [product.slug, product]));
  return rows.map((row) => {
    const existing = bySlug.get(row.slug);
    const cmsImage = typeof row.content_data.media_asset_id === "string" ? images.get(row.content_data.media_asset_id) : undefined;
    return { name: row.title, slug: row.slug, shortDescription: row.summary, category: categoryOf(row) ?? existing?.category ?? "MLN product", image: cmsImage ?? existing?.image ?? null, isPlaceholder: false, body: bodyOf(row), pinned: row.content_data.pinned === true, spotlight: row.content_data.spotlight === true };
  }).sort((a, b) => Number(b.pinned) - Number(a.pinned));
}

export async function getPublicServices(fallback: Service[]): Promise<Service[]> {
  return fallback;
}

export async function getPublicBulletins(fallback: BulletinEntry[]): Promise<BulletinEntry[]> {
  const rows = await getPublished("bulletin");
  if (rows === null) return fallback;
  const images = await getPublishedImages(rows);
  return rows.map((row) => ({
    title: row.title, slug: row.slug, category: categoryOf(row)?.trim() || "Other", publicationDate: (row.publish_at ?? new Date().toISOString()).slice(0, 10),
    shortDescription: row.summary, image: typeof row.content_data.media_asset_id === "string" ? images.get(row.content_data.media_asset_id) ?? null : null, featured: false, isDemo: false, body: bodyOf(row),
  }));
}
