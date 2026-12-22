import { createHash } from "node:crypto";

const responseCsp = [
  "base-uri 'none'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "frame-src 'none'",
  "form-action 'self'",
  "connect-src 'self'",
  "font-src 'self'",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "style-src 'self' 'unsafe-inline'",
  "manifest-src 'self'",
  "worker-src 'none'",
].join("; ");

export function pagesHeaders({ preview, downloads }) {
  const attachmentRules = downloads.size ? [
    "/downloads/*",
    ...[...downloads].filter((name) => !name.startsWith("downloads/")).map((name) => `/${name}`),
  ] : [];
  if (attachmentRules.length >= 100 || attachmentRules.some((rule) => rule.length > 1_800)) {
    throw new Error("Use the downloads directory to stay within the Pages header rules limit.");
  }
  return [
    "/*",
    `  Content-Security-Policy: ${responseCsp}`,
    "  X-Content-Type-Options: nosniff",
    "  Referrer-Policy: strict-origin-when-cross-origin",
    "  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()",
    "  X-Frame-Options: DENY",
    ...(preview ? ["  X-Robots-Tag: noindex, nofollow"] : []),
    "/videos/hls/*/index.m3u8",
    "  Content-Type: application/vnd.apple.mpegurl",
    "/videos/hls/*/init.mp4",
    "  Content-Type: video/mp4",
    "/videos/hls/*/segment_*.m4s",
    "  Content-Type: video/mp4",
    ...attachmentRules.flatMap((rule) => [
      rule,
      "  X-Robots-Tag: noindex",
      "  Content-Security-Policy: default-src 'none'; sandbox",
    ]),
    "",
  ].join("\n");
}

export function protectDocument(html) {
  const hashes = new Set();
  for (const match of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi)) {
    if (match[1].length) {
      // The HTML parser normalizes line endings before evaluating scripts.
      const hash = createHash("sha256").update(match[1].replace(/\r\n?/g, "\n")).digest("base64");
      hashes.add(`'sha256-${hash}'`);
    }
  }
  const charset = /<head>\s*<meta charset="utf-8"\s*\/?\s*>/i;
  if (!charset.test(html)) throw new Error("Could not place script policy before document resources.");
  const sources = ["'self'", ...hashes].join(" ");
  return html.replace(charset, `$&<meta http-equiv="Content-Security-Policy" content="script-src ${sources}; script-src-attr 'none'"/>`);
}
