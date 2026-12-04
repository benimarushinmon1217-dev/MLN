import "server-only";

export function getApprovedSiteOrigin(): string | null {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  const previewUrl =
    process.env.VERCEL_ENV === "preview" && process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : null;
  const siteUrl = configured || previewUrl;
  if (!siteUrl) return null;
  try {
    const url = new URL(siteUrl);
    if ((url.protocol === "https:" && !url.username && !url.password) || (url.protocol === "http:" && url.hostname === "localhost")) return url.origin;
    return null;
  } catch { return null; }
}

export function requestIsSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  const allowed = getApprovedSiteOrigin();
  if (allowed) return origin === allowed;
  return process.env.NODE_ENV !== "production" && Boolean(origin && origin === new URL(request.url).origin);
}
