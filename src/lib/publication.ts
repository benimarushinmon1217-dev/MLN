import type { BulletinEntry, Product, PublicationStatus, SeoContent } from "../types/content";
import { resourceFilePattern } from "./publication-policy.mjs";
export { listedPublishedProducts, publishedBulletins, publishedProducts, publishedServices, resourceFilePattern } from "./publication-policy.mjs";

export const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

type ResourceBase = {
  id: string;
  title: string;
  description: string;
  category: string;
  revision: string;
  publication: PublicationStatus;
  productIds?: string[];
};

export type ResourceRecord = ResourceBase & (
  | { kind: "file"; filename: string }
  | { kind: "product-sheet" | "family-brochure" | "catalog" | "corporate-profile" }
);

export type PublicResource = ResourceRecord & { byteSize?: number; downloadPath?: string; routeSlug?: string; seo?: SeoContent };

export type VerifiedChannel = {
  id: string;
  label: string;
  kind: "email" | "phone" | "messaging" | "social";
  value: string;
  verified: boolean;
};

export type SelectionRule = {
  id: string;
  label: string;
  explanation: string;
  selectionIds: string[];
  publication: PublicationStatus;
};

export type TranslationRecord = {
  locale: "fil";
  sourcePath: string;
  title: string;
  description: string;
  paragraphs: string[];
  revision: string;
  publication: PublicationStatus;
};

export type ShowroomPublication = {
  resources: Exclude<ResourceRecord, { kind: "file" }>[];
  channels: VerifiedChannel[];
  selectionRules: SelectionRule[];
  translations: TranslationRecord[];
};

export function isReviewOrigin(origin: string | undefined) {
  return origin === "https://example.invalid" ||
    /^http:\/\/(?:localhost|127\.0\.0\.1)(?::\d{1,5})?$/.test(origin ?? "");
}

export function isLocalSampleBuild() {
  const configured = process.env.MLN_REVIEW_SAMPLES;
  const origin = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  const hosted = Boolean(process.env.CF_PAGES || process.env.VERCEL || process.env.VERCEL_ENV ||
    process.env.CI || process.env.GITHUB_ACTIONS);
  const localDevelopment = process.env.NODE_ENV === "development" && configured === undefined &&
    !hosted && (!origin || isReviewOrigin(origin));
  if (configured !== "1" && !localDevelopment) return false;
  const allowedOrigin = isReviewOrigin(origin) || (localDevelopment && !origin);
  if (hosted || !allowedOrigin) {
    throw new Error("MLN_REVIEW_SAMPLES requires a reserved local review origin.");
  }
  return true;
}

export function orderBulletins(entries: BulletinEntry[]) {
  return [...entries].sort((a, b) => Number(b.featured) - Number(a.featured) ||
    (a.order ?? Number.MAX_SAFE_INTEGER) - (b.order ?? Number.MAX_SAFE_INTEGER) ||
    b.publicationDate.localeCompare(a.publicationDate) || a.title.localeCompare(b.title));
}

export function safeContentLink(href: string) {
  if (/^\/(?![\/\\])[a-z0-9/_.-]*(?:#[a-z0-9_-]+)?$/.test(href) &&
      !href.split("#")[0].split("/").some((part) => part === ".." || part === ".")) return href;
  if (/^#[a-z0-9_-]+$/.test(href)) return href;
  return undefined;
}

export function approvedResources(records: ResourceRecord[], products: Product[]) {
  const ids = new Set<string>();
  const filenames = new Set<string>();
  const productIds = new Map(products.map((product) => [product.slug, product.slug]));
  for (const product of products) if (product.id) productIds.set(product.id, product.slug);
  return records.filter((record) => record.publication === "published").map((record) => {
    if (!slugPattern.test(record.id) || ids.has(record.id) ||
        ![record.title, record.description, record.category, record.revision].every((value) => value?.trim()) ||
        record.productIds?.some((id) => !productIds.has(id))) {
      throw new Error(`Invalid or duplicate published resource: ${record.id}`);
    }
    ids.add(record.id);

    if (record.kind === "file") {
      if (!resourceFilePattern.test(record.filename) || filenames.has(record.filename)) {
        throw new Error(`Invalid or duplicate published resource file: ${record.id}`);
      }
      filenames.add(record.filename);
    } else if (record.kind === "product-sheet" || record.kind === "family-brochure") {
      if (record.productIds?.length !== 1) throw new Error(`A product document needs one product: ${record.id}`);
    } else if (record.kind !== "catalog" && record.kind !== "corporate-profile") {
      throw new Error(`Invalid published resource type: ${record.id}`);
    }
    return { ...record, productIds: record.productIds?.map((id) => productIds.get(id) ?? id) };
  });
}

export function approvedRules(rules: SelectionRule[], validIds: ReadonlySet<string>) {
  const ids = new Set<string>();
  return rules.filter((rule) => rule.publication === "published").map((rule) => {
    if (!slugPattern.test(rule.id) || ids.has(rule.id) || !rule.label?.trim() ||
        !rule.explanation?.trim() || !rule.selectionIds?.length ||
        new Set(rule.selectionIds).size !== rule.selectionIds.length ||
        rule.selectionIds.some((id) => !validIds.has(id))) {
      throw new Error(`Invalid or duplicate approved selection rule: ${rule.id}`);
    }
    ids.add(rule.id);
    return rule;
  });
}

export function channelHref(channel: VerifiedChannel, inquiry?: { subject: string; body: string }) {
  if (!channel.verified || !channel.label.trim()) return undefined;
  const { value } = channel;
  if (channel.kind === "email") {
    if (!/^[a-z0-9._+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(value)) return undefined;
    const details = inquiry
      ? `?subject=${encodeURIComponent(inquiry.subject)}&body=${encodeURIComponent(inquiry.body)}`
      : "";
    return `mailto:${value}${details}`;
  }
  if (channel.kind === "phone") return /^\+[1-9]\d{6,14}$/.test(value) ? `tel:${value}` : undefined;
  if (channel.kind !== "messaging" && channel.kind !== "social") return undefined;
  if (/[\s\\]/u.test(value)) return undefined;
  try {
    const url = new URL(value);
    const allowedHosts = ["www.facebook.com", "facebook.com", "m.me", "wa.me", "www.linkedin.com", "www.instagram.com"];
    if (url.protocol === "https:" && !url.username && !url.password && !url.port &&
        allowedHosts.includes(url.hostname) && !url.hash && url.pathname !== "/" &&
        (!url.search || (url.hostname.endsWith("facebook.com") && url.pathname === "/profile.php" &&
          /^\?id=\d+$/.test(url.search)))) return url.href;
  } catch {
    return undefined;
  }
}

export function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().startsWith(value);
}

export function detailParams(ids: string[]) {
  // An empty param list currently fails the static-export preflight. The reserved
  // param returns notFound() and is never a discoverable page.
  return (ids.length ? ids : ["_unpublished"]).map((slug) => ({ slug }));
}
