import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, posix } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { resolveSiteBuild, withLocalPreviewSamples } from "../src/lib/site-build.mjs";
import { exportFiles, pagesAssetLimit, pagesFileLimit, planPublicFiles } from "./public-files.mjs";
import { protectDocument } from "./security-headers.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const out = join(root, "out");
const requestedMode = process.argv[2] ?? "--preview";
assert.ok(["--preview", "--release"].includes(requestedMode), "Choose --preview or --release to inspect the matching export.");
const modeEnv = { ...process.env, MLN_BUILD_MODE: requestedMode.slice(2) };
const env = requestedMode === "--preview" ? withLocalPreviewSamples(modeEnv) : modeEnv;
const { mode, origin } = resolveSiteBuild(env);
const localOrigin = "https://example.invalid";
const plan = planPublicFiles(root, env);
const files = exportFiles(out);
const expectedAssets = plan.publish;
const required = [
  "index.html", "about/index.html", "products/index.html", "services/index.html",
  "bulletin/index.html", "contact/index.html", "robots.txt", "sitemap.xml", "404.html", "_headers",
];
for (const name of [...required, ...expectedAssets]) assert.ok(files.has(name), `Missing export: ${name}`);
for (const name of plan.exclude) assert.ok(!files.has(name), `Unapproved public file: ${name}`);
assert.ok(files.size <= pagesFileLimit, "Pages free-tier file limit exceeded.");

const indexes = [...files.keys()].filter((name) => /(?:^|\/)index\.html$/.test(name));
const pages = new Set(indexes.map((name) => "/" + name.slice(0, -"index.html".length)));
const canonical = new Set();
const titles = new Set();
const descriptions = new Set();
const structuredTypes = new Map();
const keyPattern = /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|sb_secret_[A-Za-z0-9_-]{25,}|gh[pousr]_[A-Za-z0-9]{32,}|github_pat_[A-Za-z0-9_]{45,}|sk-(?:proj-)?[A-Za-z0-9_-]{36,}|AKIA[A-Z0-9]{16}/;
const privatePattern = /(?:postgres(?:ql)?:\/\/[^\s"']+@|\b(?:SUPABASE_SECRET_KEY|SUPABASE_DB_PASSWORD|MLN_INITIAL_SUPER_ADMIN_EMAIL)\b|\b[A-Z]:[\\/]+(?:Users|Ramoel)[\\/]|file:\/\/\/[A-Z]:)/i;
const marked = (text) => /\bnoindex\b/i.test(text ?? "");
const headers = readFileSync(join(out, "_headers"), "utf8");
assert.match(headers, /^\/\*\n  Content-Security-Policy: /);
assert.match(headers, /frame-ancestors 'none'/);
assert.match(headers, /X-Content-Type-Options: nosniff/);
assert.match(headers, /\/videos\/hls\/\*\/index\.m3u8\r?\n  Content-Type: application\/vnd\.apple\.mpegurl/);
assert.match(headers, /\/videos\/hls\/\*\/segment_\*\.m4s\r?\n  Content-Type: video\/mp4/);
if (mode === "preview") assert.match(headers, /X-Robots-Tag: noindex, nofollow/);

function attrs(tag) {
  return Object.fromEntries([...tag.matchAll(/\s([a-z][\w-]*)="([^"]*)"/gi)].map(([, name, value]) =>
    [name.toLowerCase(), value.replaceAll("&amp;", "&")]));
}

function checkTarget(name, href, route, asset = false) {
  if (!href.startsWith("/") || href.startsWith("//")) return;
  const pathname = new URL(href, origin ?? localOrigin).pathname;
  if (pages.has(pathname)) {
    assert.ok(!asset, `${name} uses an HTML page as an asset: ${href}`);
    return;
  }
  assert.ok(files.has(pathname.slice(1)), `${name} points to missing or non-canonical URL: ${href} on ${route}`);
}

function checkStructuredData(name, html, noIndex) {
  for (const [, source] of html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)) {
    assert.ok(!noIndex, `Discoverability markup on an indexing-excluded page: ${name}`);
    const json = JSON.parse(source);
    assert.equal(json["@context"], "https://schema.org", name);
    for (const item of json["@graph"] ?? [json]) {
      const type = item["@type"];
      assert.ok(typeof type === "string" && type.length, `Missing structured data type: ${name}`);
      structuredTypes.set(type, (structuredTypes.get(type) ?? 0) + 1);
      if (item.url) assert.ok(new URL(item.url).origin === origin, `Unexpected JSON-LD URL: ${name}`);
      if (type === "Product") {
        assert.ok(item.name && item.description);
        for (const claim of ["review", "aggregateRating", "offers"]) {
          assert.ok(!(claim in item), `Unexpected commercial claim in product data: ${name}`);
        }
      }
      if (type === "Article") assert.ok(item.headline && /^\d{4}-\d{2}-\d{2}/.test(item.datePublished));
      if (type === "BreadcrumbList") {
        assert.ok(item.itemListElement.length >= 2);
        item.itemListElement.forEach((crumb, index) => {
          assert.equal(crumb.position, index + 1, name);
          assert.ok(crumb.name && (index === item.itemListElement.length - 1 || new URL(crumb.item).origin === origin));
          if (crumb.item) checkTarget(name, new URL(crumb.item).pathname, name);
        });
      }
    }
  }
}

let bytes = 0;
let jsGzip = 0;
let cssGzip = 0;
for (const [name, length] of files) {
  bytes += length;
  assert.ok(length <= pagesAssetLimit, `Oversized Pages asset: ${name}`);
  assert.ok(!/(?:^|\/)(?:\.env[^/]*|\.git|\.atlas|node_modules|admin|api|studio|functions|_worker\.js|_routes\.json|_unpublished)(?:\/|$)|\.(?:map|log|pem|p12|pfx|bak)$/i.test(name),
    `Unexpected release file: ${name}`);
  if (expectedAssets.has(name)) continue;
  assert.ok(required.includes(name) || indexes.includes(name) ||
    /^_next\/static\/[^\s]+\.(?:js|css|woff2?|png|webp|svg)$/.test(name) ||
    /^(?:[a-z0-9-]+\/)*(?:index\.txt|__next\.[^\/]+\.txt)$/.test(name) ||
    ["search-index.json", "feed.xml"].includes(name) || /^social\/[a-z0-9-]+\.png$/.test(name),
  `Unexpected generated export file: ${name}`);
  if (!/\.(?:html|txt|css|js|json|xml)$/.test(name)) continue;
  const text = readFileSync(join(out, name), "utf8");
  assert.ok(!keyPattern.test(text) && !privatePattern.test(text), `Potential sensitive output: ${name}`);
  if (name.endsWith(".js")) jsGzip += gzipSync(text).length;
  if (name.endsWith(".css")) {
    cssGzip += gzipSync(text).length;
    for (const [, href] of text.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) {
      if (href.startsWith("../")) {
        assert.ok(files.has(posix.normalize(posix.join(posix.dirname(name), href))), `Broken CSS asset: ${name}`);
      }
    }
  }
  if (!name.endsWith(".html")) continue;
  const policy = /<meta http-equiv="Content-Security-Policy" content="script-src [^"]+"\/>/;
  assert.match(text, policy, `Missing inline script protection in ${name}`);
  assert.equal(protectDocument(text.replace(policy, "")), text, `Stale script hashes in ${name}`);

  const pageTags = [...text.matchAll(/<\/?(?:a|img|video|source|track|link|script|meta|h1)\b[^>]*>/gi)]
    .filter(([tag]) => !tag.startsWith("</")).map(([tag]) => ({ tag: /^<([\w-]+)/.exec(tag)[1].toLowerCase(), ...attrs(tag) }));
  const metadata = (key) => pageTags.find((tag) => tag.name === key || tag.property === key)?.content;
  const canonicalUrl = pageTags.find((tag) => tag.tag === "link" && tag.rel === "canonical")?.href;
  const noIndex = marked(metadata("robots"));
  assert.equal(pageTags.filter((tag) => tag.tag === "h1").length, 1, `Expected one h1: ${name}`);
  if (name === "404.html") {
    assert.ok(noIndex && !canonicalUrl, "404 must be excluded from indexing.");
    continue;
  }
  const title = /<title>([^<]+)<\/title>/.exec(text)?.[1];
  const description = metadata("description");
  assert.ok(title && !titles.has(title), `Missing or duplicate title: ${name}`);
  assert.ok(description && !descriptions.has(description), `Missing or duplicate description: ${name}`);
  titles.add(title);
  descriptions.add(description);
  for (const key of ["og:title", "og:description", "og:type", "twitter:card", "twitter:title"]) {
    assert.ok(metadata(key), `Missing ${key}: ${name}`);
  }

  const route = "/" + name.slice(0, -"index.html".length);
  if (origin) {
    assert.equal(canonicalUrl, new URL(route, origin).href, `Incorrect canonical: ${name}`);
    assert.equal(metadata("og:url"), canonicalUrl, `Open Graph and canonical URLs differ: ${name}`);
    const image = new URL(metadata("og:image"));
    assert.equal(image.origin, origin, `Social image must use the public origin: ${name}`);
    checkTarget(name, image.pathname, route, true);
    assert.equal(metadata("twitter:image"), image.href, `Open Graph and X images differ: ${name}`);
    if (!noIndex) canonical.add(canonicalUrl);
  } else {
    assert.ok(noIndex && !canonicalUrl && !metadata("og:url"), `Preview must have no indexable origin: ${name}`);
  }
  checkStructuredData(name, text, noIndex);
  for (const tag of pageTags) {
    const isCanonicalRoute = tag.tag === "link" && tag.rel === "canonical";
    const isConnectionHint = tag.tag === "link" && ["preconnect", "dns-prefetch"].includes(tag.rel);
    if (tag.href && !isConnectionHint) checkTarget(name, tag.href, route, tag.tag !== "a" && !isCanonicalRoute);
    for (const target of [tag.src, tag.poster, ...((tag.srcset ?? "").split(",").map((s) => s.trim().split(/\s+/)[0]))]) {
      if (target) checkTarget(name, target, route, true);
    }
    if (tag.tag === "img") assert.ok("alt" in tag, `Image is missing alternative text markup: ${name}`);
  }
}

const sitemap = readFileSync(join(out, "sitemap.xml"), "utf8");
assert.match(sitemap, /<urlset\s+[^>]+>/);
const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => url);
assert.equal(urls.length, new Set(urls).size, "Duplicate sitemap URLs.");
assert.deepEqual(new Set(urls), canonical, "Sitemap and indexable HTML pages differ.");
const robots = readFileSync(join(out, "robots.txt"), "utf8");
assert.match(robots, /^User-Agent: \*\r?\nAllow: \//i);
if (urls.length) assert.ok(robots.includes(`Sitemap: ${origin}/sitemap.xml`));
else assert.ok(!robots.includes("Sitemap:"), "A noindex export should not advertise an empty sitemap.");

console.log(`Verified ${indexes.length} public pages, ${urls.length} sitemap URLs, ${files.size} files, and ${bytes} export bytes.`);
console.log(`Structured data: ${JSON.stringify(Object.fromEntries(structuredTypes))}. Export chunks gzipped individually: JS ${jsGzip}, CSS ${cssGzip} bytes.`);
