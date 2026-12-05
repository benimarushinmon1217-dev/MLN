type SiteOriginEnvironment = {
  NEXT_PUBLIC_SITE_URL?: string;
  VERCEL?: string;
  VERCEL_ENV?: string;
  VERCEL_URL?: string;
  VERCEL_BRANCH_URL?: string;
  NODE_ENV?: string;
};

function parseOrigin(value: string | undefined, allowLocalhost: boolean): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.username || url.password) return null;
    if (url.protocol === "https:") return url.origin;
    if (allowLocalhost && url.protocol === "http:" && url.hostname === "localhost") return url.origin;
    return null;
  } catch {
    return null;
  }
}

function parseVercelHostname(hostname: string | undefined): string | null {
  if (!hostname || hostname.includes("/") || hostname.includes("@")) return null;
  return parseOrigin(`https://${hostname}`, false);
}

export function resolveApprovedSiteOrigin(env: SiteOriginEnvironment): string | null {
  if (isVercelPreview(env)) {
    return parseVercelHostname(env.VERCEL_URL);
  }

  return parseOrigin(env.NEXT_PUBLIC_SITE_URL, env.NODE_ENV !== "production");
}

export function resolveCmsAuthRedirectOrigin(env: SiteOriginEnvironment): string | null {
  if (isVercelPreview(env)) {
    // Require the stable Git branch alias so Supabase's exact redirect
    // allowlist matches every Preview deployment. Fail closed if unavailable.
    return parseVercelHostname(env.VERCEL_BRANCH_URL);
  }

  return parseOrigin(env.NEXT_PUBLIC_SITE_URL, env.NODE_ENV !== "production");
}

function isVercelPreview(env: SiteOriginEnvironment): boolean {
  return env.VERCEL_ENV === "preview" || (env.VERCEL === "1" && env.VERCEL_ENV !== "production");
}
