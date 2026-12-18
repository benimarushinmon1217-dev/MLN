import type { Metadata } from "next";
import type { SeoContent } from "@/types/content";
import { getSiteContentSettings } from "./atlas-content";
import { resolveSiteBuild } from "./site-build.mjs";
import { socialCardFile } from "./social-card";
import { toTitleCase } from "./typography";

const settings = getSiteContentSettings();
const { defaultDescription, siteName } = settings;

export function isPublicIndexDisabled() {
  return resolveSiteBuild().mode !== "release" || settings.indexable === false;
}

export function getPublicSiteUrl(): URL | undefined {
  const { origin } = resolveSiteBuild();
  return origin ? new URL(origin) : undefined;
}

export function createPageMetadata({
  title,
  description,
  pathname,
  noIndex = false,
  openGraphType = "website",
  publishedTime,
  absoluteTitle = false,
  seo,
}: {
  title: string;
  description: string;
  pathname: string;
  noIndex?: boolean;
  openGraphType?: "website" | "article";
  publishedTime?: string;
  absoluteTitle?: boolean;
  seo?: SeoContent;
}): Metadata {
  const siteUrl = getPublicSiteUrl();
  const canonicalPath = pathname.endsWith("/") ? pathname : `${pathname}/`;
  const canonicalUrl = siteUrl ? new URL(canonicalPath, siteUrl).toString() : undefined;
  const overrides = seo ?? settings.pageSeo?.[canonicalPath];
  const pageTitle = overrides?.title ?? toTitleCase(title);
  const pageDescription = overrides?.description ?? (description || defaultDescription);
  const image = overrides?.image ?? settings.socialImage;
  const generated = socialCardFile(canonicalPath) ?? "company.png";
  const images = siteUrl ? image
    ? [{ url: new URL(image.src, siteUrl), alt: image.alt }]
    : [{ url: new URL(`/social/${generated}`, siteUrl), alt: `${pageTitle} | ${siteName}`, width: 1200, height: 630 }]
    : undefined;
  const indexDisabled = isPublicIndexDisabled();

  return {
    title: absoluteTitle ? { absolute: pageTitle } : pageTitle,
    description: pageDescription,
    alternates: { ...(canonicalUrl ? { canonical: canonicalUrl } : {}),
      types: { "application/atom+xml": siteUrl ? new URL("/feed.xml", siteUrl).href : "/feed.xml" } },
    openGraph: {
      ...(openGraphType === "article" ? { type: "article", publishedTime } : { type: "website" }),
      siteName,
      title: pageTitle,
      description: pageDescription,
      ...(images ? { images } : {}),
      ...(canonicalUrl ? { url: canonicalUrl } : {}),
    },
    twitter: {
      card: images ? "summary_large_image" : "summary",
      title: pageTitle,
      description: pageDescription,
      ...(images ? { images } : {}),
    },
    ...(noIndex || overrides?.noIndex || indexDisabled
      ? { robots: { index: false, follow: !indexDisabled } }
      : {}),
  };
}

export const rootMetadata: Metadata = {
  metadataBase: getPublicSiteUrl(),
  title: {
    default: `${siteName} | Official Website`,
    template: `%s | ${siteName}`,
  },
  description: defaultDescription,
  openGraph: {
    type: "website",
    siteName,
    title: `${siteName} | Official Website`,
    description: defaultDescription,
  },
  twitter: {
    card: "summary",
    title: `${siteName} | Official Website`,
    description: defaultDescription,
  },
  ...(isPublicIndexDisabled() ? { robots: { index: false, follow: false } } : {}),
};
