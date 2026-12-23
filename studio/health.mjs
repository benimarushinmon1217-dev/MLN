import { createReadStream } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { indexablePaths, inspectReferences, publicPaths, validateContent } from "../src/content/schema.mjs";
import { AtlasError, filesUnder, git, regularFile } from "./core.mjs";

const PAGE_LIMIT = 25 * 1024 * 1024;
const badPath = /(?:^|\/)(?:\.[\w.-]+|admin|api|functions|keystatic|studio|node_modules|backups|drafts)(?:\/|$)|\.(?:atlb|bundle|pem|pfx|key)$/i;
const textFile = /(?:\.(?:html|txt|xml|json|js|css|rsc|map|svg)|^_headers)$/i;
const isCredential = /-----BEGIN (?:[A-Z0-9]+ )?PRIVATE KEY-----|\b(?:sb_secret_[A-Za-z0-9_-]{25,}|gh[pousr]_[A-Za-z0-9_]{32,}|github_pat_[A-Za-z0-9_]{35,})\b/;
const base = new URL("https://atlas.invalid");
// Public app pages outside the approved-content route model still belong in verified exports.
const PUBLIC_APP_ROUTES = new Set(["calculator/index.html"]);

export function assertContent(content) {
  const errors = validateContent(content);
  if (errors.length) throw new AtlasError(errors.slice(0, 25).join("\n"), 422);
  return { references: inspectReferences(content).length };
}

export function freshness(content, today = new Date().toISOString().slice(0, 10)) {
  const issues = [];
  for (const key of ["products", "services", "bulletins", "resources"]) {
    for (const row of content[key]) {
      const id = row.id;
      if (row.reviewDate && row.reviewDate <= today) issues.push({ section: key, id, detail: "Review date reached" });
      if (row.expiresOn && row.expiresOn <= today) issues.push({ section: key, id, detail: "Announcement expired" });
      if (key === "bulletins" && !row.publicationDate) issues.push({ section: key, id, detail: "Publication date missing" });
    }
  }
  for (const issue of validateContent(content)) issues.push({ detail: issue });
  return issues;
}

async function fileDigest(file) {
  const hash = createHash("sha256");
  for await (const part of createReadStream(file)) hash.update(part);
  return hash.digest("hex");
}

function decodeAttribute(text) {
  return text.replaceAll("&amp;", "&").replaceAll("&#x2F;", "/").replaceAll("&#x26;", "&");
}

function publicTarget(value, pathname) {
  if (!value || /^(?:#|mailto:|tel:|data:|https?:|\/\/)/i.test(value)) return null;
  const url = new URL(decodeAttribute(value), new URL(pathname, base));
  if (url.origin !== base.origin) return null;
  return decodeURIComponent(url.pathname).slice(1);
}

export async function inspectExport(directory, { content, origin, preview = false, sentinels = [], hash = false } = {}) {
  const names = await filesUnder(directory);
  const present = new Set(names);
  const issues = new Set();
  const files = [];
  let bytes = 0;
  let javascriptGzip = 0;
  let cssGzip = 0;
  let mediaBytes = 0;
  const externalLinks = new Set();
  if (names.length > 20_000) issues.add("Export exceeds the Pages free-plan file count.");
  for (const required of ["index.html", "404.html", "sitemap.xml", "robots.txt"]) {
    if (!present.has(required)) issues.add(`Missing ${required}.`);
  }
  const legacyRoutes = new Set(["404/index.html", "_not-found/index.html"]);
  const expected = content ? new Set(publicPaths(content, { samples: preview }).map((route) => `${route.slice(1)}index.html`)) : null;
  for (const item of expected ?? []) if (!present.has(item)) issues.add(`Missing ${item}.`);
  const paths = new Set(names.filter((name) => name.endsWith("/index.html") || name === "index.html"));
  for (const name of names) {
    const filename = path.join(directory, name);
    const { size } = await stat(filename);
    bytes += size;
    if (/^(?:images|videos|media|downloads)\//.test(name)) mediaBytes += size;
    if (badPath.test(name)) issues.add(`Private or unexpected export path ${name}.`);
    if (size > PAGE_LIMIT) issues.add(`Asset exceeds 25 MiB: ${name}.`);
    if (hash) files.push({ name, bytes: size, sha256: await fileDigest(filename) });
    if (!textFile.test(name) && !sentinels.length) continue;
    const data = await readFile(filename);
    for (const sentinel of sentinels) if (data.includes(sentinel)) issues.add(`Draft sentinel found in ${name}.`);
    if (!textFile.test(name)) continue;
    const text = data.toString("utf8");
    if (isCredential.test(text)) issues.add(`Potential credential in ${name}.`);
    if (name.endsWith(".js")) javascriptGzip += gzipSync(data).length;
    if (name.endsWith(".css")) cssGzip += gzipSync(data).length;
    if (!paths.has(name) || ["404/index.html", "_not-found/index.html"].includes(name)) continue;
    const route = `/${name.slice(0, -"index.html".length)}`;
    if (expected && !expected.has(name) && !legacyRoutes.has(name) && !PUBLIC_APP_ROUTES.has(name)) issues.add(`Unexpected HTML route ${route}.`);
    if (origin) {
      const canonical = text.match(/<link\b[^>]*\brel="canonical"[^>]*\bhref="([^"]+)"/i)?.[1];
      try {
        const url = new URL(canonical);
        const normalized = `${url.pathname.replace(/\/+$/, "")}/`;
        if (url.origin !== origin || normalized !== route || url.search || url.hash) issues.add(`Incorrect canonical for ${route}.`);
      } catch {
        issues.add(`Missing canonical for ${route}.`);
      }
    }
    for (const match of text.matchAll(/<(?:a|img|link|source|video|script)\b[^>]*?\b(?:href|src|poster)="([^"]+)"/gi)) {
      const value = match[1];
      if (value.startsWith("https://") && match[0].startsWith("<a ")) externalLinks.add(decodeAttribute(value));
      let target;
      try { target = publicTarget(value, route); } catch { issues.add(`Invalid link in ${route}.`); continue; }
      if (target === null) continue;
      const index = target && !target.endsWith("/") ? `${target}/index.html` : `${target}index.html`;
      if (!present.has(target) && !present.has(index)) issues.add(`Missing /${target} referenced by ${route}.`);
    }
  }
  if (origin && present.has("sitemap.xml")) {
    const xml = await readFile(path.join(directory, "sitemap.xml"), "utf8");
    const seen = new Set();
    for (const match of xml.matchAll(/<loc>(.*?)<\/loc>/g)) {
      try {
        const url = new URL(decodeAttribute(match[1]));
        const route = `${url.pathname.replace(/\/+$/, "")}/`;
        if (url.origin !== origin || !paths.has(`${route.slice(1)}index.html`) || seen.has(route)) issues.add(`Invalid sitemap entry ${route}.`);
        seen.add(route);
      } catch { issues.add("Invalid URL in sitemap."); }
    }
    if (content && !preview && content.settings.indexable !== false) {
      for (const route of indexablePaths(content)) if (!seen.has(route)) issues.add(`Missing ${route} from sitemap.`);
    }
  }
  return { issues: [...issues], count: names.length, routes: paths.size, bytes, mediaBytes, javascriptGzip, cssGzip,
    externalLinks: [...externalLinks], ...(hash ? { files } : {}) };
}

export async function sourceDiagnostics(root) {
  const revision = (await git(root, ["rev-parse", "HEAD"])).stdout.trim();
  const branch = (await git(root, ["rev-parse", "--abbrev-ref", "HEAD"])).stdout.trim();
  const changes = (await git(root, ["status", "--short", "--untracked-files=normal"])).stdout.trim();
  const names = (await git(root, ["ls-files", "-z", "--cached", "--others", "--exclude-standard"])).stdout.split("\0").filter(Boolean);
  const suspectFiles = [];
  for (const name of new Set(names)) {
    if (/^\.env(?!\.example$)|\.(?:pem|pfx|key)$/i.test(name)) { suspectFiles.push(name); continue; }
    if (!/\.(?:md|mjs|js|ts|tsx|json|jsonc|html|yml|yaml|sql)$/i.test(name)) continue;
    try {
      const file = await regularFile(root, name);
      if ((await stat(file)).size < 3_000_000 && isCredential.test(await readFile(file, "utf8"))) suspectFiles.push(name);
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
  return { revision, branch, changes: changes.split("\n").filter(Boolean), suspectFiles, node: process.version };
}

export async function assertExport(directory, options) {
  const health = await inspectExport(directory, options);
  if (health.issues.length) throw new AtlasError(health.issues.slice(0, 30).join("\n"), 422);
  return health;
}
