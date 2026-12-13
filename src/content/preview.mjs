export function isAtlasPreview(env = process.env) {
  if (env.MLN_ATLAS_PREVIEW !== "1") return false;
  const origin = env.NEXT_PUBLIC_SITE_URL?.trim() ?? "";
  const isLocalOrigin = origin === "https://example.invalid" || /^http:\/\/localhost(?::\d{1,5})?$/u.test(origin);
  if (!isLocalOrigin || env.VERCEL || env.VERCEL_ENV || env.CF_PAGES || env.GITHUB_ACTIONS) {
    throw new Error("Atlas preview requires a reserved local origin and a local build.");
  }
  return true;
}
