import type { MetadataRoute } from "next";
import { getPublicSiteUrl, isPublicIndexDisabled } from "@/lib/metadata";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getPublicSiteUrl();
  const blocked = isPublicIndexDisabled();

  return {
    rules: {
      userAgent: "*",
      // Crawlers must be able to read the page-level noindex on a preview.
      allow: "/",
    },
    ...(siteUrl && !blocked ? { sitemap: new URL("/sitemap.xml", siteUrl).toString() } : {}),
  };
}
