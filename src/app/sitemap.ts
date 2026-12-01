import type { MetadataRoute } from "next";
import { getPublicContentSource } from "@/lib/content-source";
import { getPublicSiteUrl } from "@/lib/metadata";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getPublicSiteUrl();

  if (!siteUrl) {
    throw new Error("Set NEXT_PUBLIC_SITE_URL before requesting the production sitemap.");
  }

  const contentSource = getPublicContentSource();
  const [products, bulletins] = await Promise.all([
    contentSource.getProducts(),
    contentSource.getBulletins(),
  ]);
  const paths = [
    "/",
    "/about",
    "/products",
    "/services",
    "/bulletin",
    "/contact",
    ...products.filter((product) => !product.isPlaceholder).map((product) => `/products/${product.slug}`),
    ...bulletins.filter((entry) => !entry.isDemo).map((entry) => `/bulletin/${entry.slug}`),
  ];

  return paths.map((pathname) => ({
    url: new URL(pathname, siteUrl).toString(),
  }));
}
