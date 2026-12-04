import type { Metadata } from "next";

const siteName = "Modern Life Network Incorporated";
const defaultDescription =
  "Public information website for Modern Life Network Incorporated (MLN).";
const isPreviewDeployment = process.env.VERCEL_ENV === "preview";

export function getPublicSiteUrl(): URL | undefined {
  const configuredUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  const previewUrl =
    process.env.VERCEL_ENV === "preview" && process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : undefined;
  // Preview canonical URLs must stay on the Preview deployment, even when a
  // shared NEXT_PUBLIC_SITE_URL variable points at localhost or production.
  const siteUrlValue = previewUrl || configuredUrl;

  if (!siteUrlValue) {
    return undefined;
  }

  let siteUrl: URL;

  try {
    siteUrl = new URL(siteUrlValue);
  } catch {
    throw new Error("NEXT_PUBLIC_SITE_URL must be an absolute HTTPS origin.");
  }

  const isLocalDevelopmentOrigin =
    process.env.NODE_ENV !== "production" &&
    siteUrl.protocol === "http:" &&
    siteUrl.hostname === "localhost";

  if (
    (siteUrl.protocol !== "https:" && !isLocalDevelopmentOrigin) ||
    siteUrl.username ||
    siteUrl.password ||
    siteUrl.pathname !== "/" ||
    siteUrl.search ||
    siteUrl.hash
  ) {
    throw new Error(
      "NEXT_PUBLIC_SITE_URL must be an HTTPS origin or localhost during development, without a path, query, or credentials.",
    );
  }

  return siteUrl;
}

export function createPageMetadata({
  title,
  description,
  pathname,
  noIndex = false,
  openGraphType = "website",
  absoluteTitle = false,
}: {
  title: string;
  description: string;
  pathname: string;
  noIndex?: boolean;
  openGraphType?: "website" | "article";
  absoluteTitle?: boolean;
}): Metadata {
  const siteUrl = getPublicSiteUrl();
  const canonicalUrl = siteUrl ? new URL(pathname, siteUrl).toString() : undefined;

  return {
    title: absoluteTitle ? { absolute: title } : title,
    description: description || defaultDescription,
    ...(canonicalUrl ? { alternates: { canonical: canonicalUrl } } : {}),
    openGraph: {
      type: openGraphType,
      siteName,
      title,
      description: description || defaultDescription,
      ...(canonicalUrl ? { url: canonicalUrl } : {}),
    },
    twitter: {
      card: "summary",
      title,
      description: description || defaultDescription,
    },
    ...(noIndex || isPreviewDeployment
      ? { robots: { index: false, follow: !isPreviewDeployment } }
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
  ...(isPreviewDeployment ? { robots: { index: false, follow: false } } : {}),
};
