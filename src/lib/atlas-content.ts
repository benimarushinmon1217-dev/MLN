import approved from "@/content/approved.json";
import { validateContent } from "@/content/schema.mjs";
import type { ResourceContent, SiteContentSettings } from "@/types/content";

export { isAtlasPreview } from "@/content/preview.mjs";

const errors: string[] = validateContent(approved);
if (errors.length) throw new Error(`Invalid approved content\n${errors.join("\n")}`);

export function getApprovedResources(): ResourceContent[] {
  return [...approved.resources as ResourceContent[]].sort((left, right) => (left.order ?? 0) - (right.order ?? 0));
}

export function getSiteContentSettings(): SiteContentSettings {
  return approved.settings as SiteContentSettings;
}

export function selectFeatured<T extends { id?: string }>(records: T[], ids: string[] | undefined, fallback: T[]) {
  if (!ids) return fallback;
  const byId = new Map(records.map((record) => [record.id, record]));
  return ids.map((id) => byId.get(id)).filter((record): record is T => Boolean(record));
}
