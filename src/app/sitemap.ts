import type { MetadataRoute } from "next";
import approved from "@/content/approved.json";
import { indexablePaths } from "@/content/schema.mjs";
import { getPublicContentSource, getPublicResources } from "@/lib/content-source";
import { getPublicSiteUrl, isPublicIndexDisabled } from "@/lib/metadata";
import { resourceHref } from "@/lib/resources";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = getPublicSiteUrl();

  if (!siteUrl || isPublicIndexDisabled()) return [];
  const source = getPublicContentSource();
  const content = { ...approved, products: source.getProducts(), bulletins: source.getBulletins() };
  const paths = new Set([
    ...indexablePaths(content),
    ...getPublicResources().filter((item) => !item.seo?.noIndex).map(resourceHref),
  ]);

  return Array.from(paths, (pathname) => ({
    url: new URL(pathname, siteUrl).toString(),
  }));
}
