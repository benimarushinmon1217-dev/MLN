import type { MetadataRoute } from "next";
import { getPublicContentSource } from "@/lib/content-source";
import { getPublicSiteUrl } from "@/lib/metadata";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = getPublicSiteUrl();

  if (!siteUrl) {
    throw new Error("Set NEXT_PUBLIC_SITE_URL before requesting the production sitemap.");
  }

  const contentSource = getPublicContentSource();
  const products = contentSource.getProducts();
  const bulletins = contentSource.getBulletins();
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