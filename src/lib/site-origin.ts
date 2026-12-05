import "server-only";
import { resolveApprovedSiteOrigin, resolveCmsAuthRedirectOrigin } from "./site-origin-core";

export function getApprovedSiteOrigin(): string | null {
  return resolveApprovedSiteOrigin(process.env);
}

export function getCmsAuthRedirectOrigin(): string | null {
  return resolveCmsAuthRedirectOrigin(process.env);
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
