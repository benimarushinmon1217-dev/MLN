import assert from "node:assert/strict";
import { readdir } from "node:fs/promises";
import { exportDirectory, serveStatic } from "./serve-static.mjs";

const site = await serveStatic();
try {
  const files = (await readdir(exportDirectory, { recursive: true })).map((file) => file.replaceAll("\\", "/"));
  const paths = files
    .filter((file) => /(?:^|\/)index\.html$/.test(file))
    .map((file) => "/" + file.slice(0, -"index.html".length)).sort();
  for (const path of [...paths, "/sitemap.xml", "/robots.txt", "/feed.xml", "/search-index.json"]) {
    const response = await fetch(site.origin + path, { redirect: "manual" });
    assert.equal(response.status, 200, path);
    assert.equal(response.headers.get("x-content-type-options"), "nosniff", path);
    assert.equal(response.headers.get("x-frame-options"), "DENY", path);
    assert.match(response.headers.get("content-security-policy"), /frame-ancestors 'none'/, path);
    assert.match(response.headers.get("permissions-policy"), /geolocation=\(\)/, path);
    assert.equal(response.headers.get("referrer-policy"), "strict-origin-when-cross-origin", path);
    await response.body.cancel();
  }
  for (const [encoding, path] of [
    ["br;q=1, gzip;q=0", "/"],
    ["br;q=1, gzip;q=0", "/products/"],
    ["gzip;q=1, br;q=0", "/search/"],
    ["gzip;q=1, br;q=0", "/sitemap.xml"],
  ]) {
    const response = await fetch(site.origin + path, { headers: { "accept-encoding": encoding } });
    const expected = encoding.startsWith("br") ? "br" : "gzip";
    assert.equal(response.headers.get("content-encoding"), expected, path);
    assert.match(response.headers.get("vary"), /accept-encoding/i, path);
    assert.match(await response.text(), path === "/sitemap.xml" ? /<urlset/ : /<html/);
  }
  const missing = ["/admin/", "/admin/login/", "/api/admin/content", "/api/inquiries", "/studio/",
    "/.atlas/", "/.env.local", "/supabase/", "/_headers", "/_not-found/",
    "/bulletin/_unpublished/", "/products/nonexistent/", "/missing-route", "/videos/mln-video-01.mp4"];
  for (const path of missing) {
    const response = await fetch(site.origin + path, { redirect: "manual" });
    assert.equal(response.status, 404, path);
    if (path === "/missing-route") assert.match(await response.text(), /Page Not Found/);
    else await response.body?.cancel();
  }
  const segments = files.filter((file) => /(?:^|\/)__next\.[^/]+\.__PAGE__\.txt$/.test(file));
  for (const segment of segments) {
    const response = await fetch(site.origin + "/" + segment);
    assert.equal(response.status, 200, segment);
    assert.match(response.headers.get("content-type"), /^text\/plain/, segment);
    await response.body.cancel();
  }
  assert.ok(segments.length > 0, "Expected static client navigation payloads");
  const mp4Videos = files.filter((file) => /^videos\/[^/]+\.mp4$/.test(file));
  assert.ok(mp4Videos.length > 0, "Expected exported MP4 video files");
  for (const video of mp4Videos) {
    const media = await fetch(site.origin + "/" + video, { headers: { Range: "bytes=0-63" } });
    assert.equal(media.status, 206, video);
    assert.equal(media.headers.get("accept-ranges"), "bytes", video);
    assert.equal(media.headers.get("content-type"), "video/mp4", video);
    assert.match(media.headers.get("content-range"), /^bytes 0-63\/\d+$/, video);
    assert.equal((await media.arrayBuffer()).byteLength, 64, video);
    const badRange = await fetch(site.origin + "/" + video, { headers: { Range: "bytes=999999999-" } });
    assert.equal(badRange.status, 416, `${video} unsatisfiable range`);
    await badRange.body?.cancel();
  }
  const hlsFiles = files.filter((file) => /^videos\/hls\/[^/]+\/(?:index\.m3u8|init\.mp4|segment_\d+\.m4s)$/.test(file));
  assert.ok(hlsFiles.length >= 20, "Expected generated HLS manifests, init segments and media segments");
  for (const file of hlsFiles) {
    const response = await fetch(site.origin + "/" + file);
    assert.equal(response.status, 200, file);
    const expectedType = file.endsWith(".m3u8") ? "application/vnd.apple.mpegurl" : "video/mp4";
    assert.equal(response.headers.get("content-type").split(";")[0], expectedType, file);
    if (file.endsWith("index.m3u8")) {
      const playlist = await response.text();
      assert.match(playlist, /^#EXTM3U/m, file);
      assert.match(playlist, /#EXT-X-MAP:URI="init\.mp4"/, file);
      assert.match(playlist, /segment_\d+\.m4s/, file);
    } else {
      await response.body?.cancel();
    }
  }
  const post = await fetch(site.origin + "/", { method: "POST" });
  assert.equal(post.status, 405);
  const withoutSlash = await fetch(site.origin + "/about", { redirect: "manual" });
  assert.ok([301, 302, 307, 308].includes(withoutSlash.status));
  assert.equal(new URL(withoutSlash.headers.get("location"), site.origin).pathname, "/about/");
  console.log(`Static HTTP verified ${paths.length} direct pages, four indexes, ${missing.length} absent paths, ${segments.length} router segments, headers, media ranges and directory redirects.`);
} finally {
  await site.close();
}
