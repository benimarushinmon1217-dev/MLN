const placeholderNames = new Set(["example.com", "domain.com", "yourdomain.com", "your-domain.com"]);

export function resolveSiteBuild(env = process.env) {
  const mode = env.MLN_BUILD_MODE ?? "preview";
  if (mode !== "release" && mode !== "preview") {
    throw new Error("MLN_BUILD_MODE must be preview or release.");
  }

  const samples = env.MLN_REVIEW_SAMPLES === "1";
  const localOnly = samples || env.MLN_ATLAS_PREVIEW === "1";
  if (localOnly && (mode === "release" || env.CF_PAGES || env.VERCEL || env.VERCEL_ENV || env.CI || env.GITHUB_ACTIONS)) {
    throw new Error("Sample and Atlas draft content is limited to local previews.");
  }
  if (mode === "preview") return { mode, samples, origin: undefined };

  const guidance = "Set NEXT_PUBLIC_SITE_URL to the approved public HTTPS .com origin, without a port, path, query, fragment or credentials.";
  const configured = env.NEXT_PUBLIC_SITE_URL?.trim() ?? "";
  const match = /^https:\/\/([a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*\.com)\/?$/i.exec(configured);
  const host = match?.[1].toLowerCase();
  if (!host || host.length > 253 || host.split(".").some((part) => part.length > 63) ||
      host.split(".").some((_, i, parts) => placeholderNames.has(parts.slice(i).join(".")))) {
    throw new Error(guidance);
  }
  return { mode, samples, origin: new URL(configured).origin };
}
