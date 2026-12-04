import "server-only";

export function getApprovedSiteOrigin(): string | null {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  const previewUrl =
    process.env.VERCEL_ENV === "preview" && process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : null;
  // A Preview deployment must use its HTTPS deployment URL for same-origin
  // checks and page links, even if a shared site URL points to localhost.
  const siteUrl = previewUrl || configured;
  if (!siteUrl) return null;
  try {
    const url = new URL(siteUrl);
    if ((url.protocol === "https:" && !url.username && !url.password) || (url.protocol === "http:" && url.hostname === "localhost")) return url.origin;
    return null;
  } catch { return null; }
}

export function getCmsAuthRedirectOrigin(): string | null {
  const branchUrl =
    process.env.VERCEL_ENV === "preview" && process.env.VERCEL_BRANCH_URL
      ? `https://${process.env.VERCEL_BRANCH_URL}`
      : null;
  if (!branchUrl) return getApprovedSiteOrigin();
  try {
    const url = new URL(branchUrl);
    return url.protocol === "https:" && !url.username && !url.password ? url.origin : null;
  } catch {
    return null;
  }
}

export function requestIsSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (process.env.VERCEL_ENV === "preview") {
    try {
      const requestUrl = new URL(request.url);
      return requestUrl.protocol === "https:" && origin === requestUrl.origin;
    } catch {
      return false;
    }
  }
  const allowed = getApprovedSiteOrigin();
  if (allowed) return origin === allowed;
  return process.env.NODE_ENV !== "production" && Boolean(origin && origin === new URL(request.url).origin);
}
