import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { handleVideoRange as handleRange, parseByteRange } from "../hosting/pages-range/range.mjs";
import { videoManifest } from "../hosting/pages-range/video-manifest.mjs";
import { createHash } from "node:crypto";
import { assertNoReviewSamples } from "../scripts/check-staging-samples.mjs";
import { checkRangeResponse } from "../scripts/verify-staging-range.mjs";

const bytes = Uint8Array.from({ length: 100 }, (_, i) => i);
const handleVideoRange = (request, assets) => handleRange(request, assets, undefined, { "/videos/test.mp4": { bytes: 100 } });
function asset(status = 200) {
  return { async fetch(request) {
    assert.equal(request.headers.get("range"), null);
    return new Response(bytes, { status, headers: { "content-length": "100", etag: '"v1"' } });
  } };
}
const request = (range, extra = {}) => new Request("https://example.invalid/videos/test.mp4", { headers: { range, ...extra } });

test("Pages Functions only include original MP4 Range routes and exclude static HLS assets", () => {
  const routes = JSON.parse(readFileSync(new URL("../hosting/pages-range/_routes.json", import.meta.url), "utf8"));
  assert.deepEqual(routes.include, Object.keys(videoManifest));
  assert.deepEqual(routes.exclude, ["/videos/hls/*"]);
});

test("single ranges, suffixes and invalid ranges are bounded", () => {
  assert.deepEqual(parseByteRange("bytes=2-4", 100), { start: 2, end: 4 });
  assert.deepEqual(parseByteRange("bytes=90-", 100), { start: 90, end: 99 });
  assert.deepEqual(parseByteRange("bytes=-4", 100), { start: 96, end: 99 });
  assert.deepEqual(parseByteRange("bytes=-200", 100), { start: 0, end: 99 });
  for (const range of ["bytes=100-", "bytes=4-2", "bytes=-0"]) assert.equal(parseByteRange(range, 100), false);
  for (const range of ["items=0-1", "bytes=0-1,4-5", "bytes=-", "bytes=999999999999999999999-"]) assert.equal(parseByteRange(range, 100), null);
});

test("optional Pages handler returns exact partial bytes and unsatisfiable responses", async () => {
  const partial = await handleVideoRange(request("bytes=32-63"), asset());
  assert.equal(partial.status, 206);
  assert.equal(partial.headers.get("content-range"), "bytes 32-63/100");
  assert.deepEqual(new Uint8Array(await partial.arrayBuffer()), bytes.slice(32, 64));
  const invalid = await handleVideoRange(request("bytes=100-"), asset());
  assert.equal(invalid.status, 416);
  assert.equal(invalid.headers.get("content-range"), "bytes */100");
  assert.equal((await handleVideoRange(request("bytes=0-1", { "if-range": '"old"' }), asset())).status, 200);
  assert.equal((await handleVideoRange(request("bytes=0-1", { "if-range": '"v1"' }), asset())).status, 206);
  assert.equal((await handleVideoRange(request("bytes=0-1"), asset(404))).status, 404);
});

test("Pages ranges use the verified size when the asset binding omits Content-Length", async () => {
  const binding = (headers = {}) => ({ fetch: async () => new Response(bytes, { headers: { etag: '"v1"', ...headers } }) });
  for (const [range, start, end] of [["bytes=0-", 0, 99], ["bytes=0-2", 0, 2], ["bytes=40-44", 40, 44], ["bytes=95-", 95, 99], ["bytes=-4", 96, 99]]) {
    const response = await handleVideoRange(request(range), binding());
    assert.equal(response.status, 206);
    assert.equal(response.headers.get("content-range"), `bytes ${start}-${end}/100`);
    assert.equal(response.headers.get("content-length"), String(end - start + 1));
    assert.deepEqual(new Uint8Array(await response.arrayBuffer()), bytes.slice(start, end + 1));
  }
  assert.equal((await handleVideoRange(request("bytes=100-"), binding())).status, 416);
  for (const headers of [{ "content-length": "99" }, { "content-length": "invalid" }, { "content-encoding": "gzip" }]) {
    assert.equal((await handleVideoRange(request("bytes=0-1"), binding(headers))).status, 502);
  }
  assert.equal((await handleVideoRange(request("bytes=0-1"), { fetch: async () => new Response(null) })).status, 502);
  assert.equal((await handleVideoRange(request("bytes=0-1", { "if-range": '"old"' }), binding())).status, 200);
  assert.equal((await handleVideoRange(request("bytes=0-1,4-5"), binding())).status, 200);
  const dated = binding({ "last-modified": "Sat, 19 Dec 2026 00:00:00 GMT" });
  assert.equal((await handleVideoRange(request("bytes=0-1", { "if-range": "Sat, 19 Dec 2026 00:00:00 GMT" }), dated)).status, 206);
  assert.equal((await handleVideoRange(request("bytes=0-1", { "if-range": "Sun, 20 Dec 2026 00:00:00 GMT" }), dated)).status, 200);
  assert.equal((await handleVideoRange(request("bytes=0-1", { "if-range": 'W/"v1"' }), binding())).status, 200);
});

test("full-file Pages ranges pass through the validated stream without slicing", async () => {
  let assetBody;
  const binding = { async fetch() {
    const response = new Response(bytes, { headers: { "content-length": "100", etag: '"v1"' } });
    assetBody = response.body;
    return response;
  } };
  const response = await handleVideoRange(request("bytes=0-"), binding);
  assert.equal(response.status, 206);
  assert.equal(response.headers.get("content-range"), "bytes 0-99/100");
  assert.equal(response.headers.get("content-length"), "100");
  assert.strictEqual(response.body, assetBody);
  assert.deepEqual(new Uint8Array(await response.arrayBuffer()), bytes);
});

test("Pages ranges preserve asset bytes, streaming failures and request boundaries", async () => {
  for (const [url, entry] of Object.entries(videoManifest)) {
    const data = readFileSync(new URL(`../public${url}`, import.meta.url));
    assert.equal(data.length, entry.bytes);
    assert.equal(createHash("sha256").update(data).digest("hex"), entry.sha256);
    const binding = { fetch: async () => new Response(data, { headers: { "content-type": "video/mp4", "cache-control": "public, max-age=60" } }) };
    const middle = Math.floor(data.length / 2);
    await Promise.all([[0, 31], [middle, middle + 31], [data.length - 32, data.length - 1]].map(async ([start, end]) => {
      const response = await handleRange(new Request(`https://example.invalid${url}`, { headers: { range: `bytes=${start}-${end}` } }), binding);
      assert.equal(response.status, 206);
      assert.equal(response.headers.get("content-range"), `bytes ${start}-${end}/${data.length}`);
      assert.equal(response.headers.get("cache-control"), "public, max-age=60");
      assert.deepEqual(Buffer.from(await response.arrayBuffer()), data.subarray(start, end + 1));
    }));
  }
  const truncated = await handleVideoRange(request("bytes=90-99"), { fetch: async () => new Response(bytes.slice(0, 50)) });
  await assert.rejects(truncated.arrayBuffer(), /ended before/);
  const seen = [];
  const passthrough = { fetch: async (req) => { seen.push(req); return new Response(null, { status: 404 }); } };
  for (const req of [new Request("https://example.invalid/private.mp4", { headers: { range: "bytes=0-1" } }),
    new Request("https://example.invalid/videos/test.mp4", { method: "HEAD" }), new Request("https://example.invalid/videos/test.mp4")]) {
    assert.equal((await handleVideoRange(req, passthrough)).status, 404);
    assert.equal(seen.at(-1), req);
  }
  let cancelled = false;
  const stream = new ReadableStream({ pull(c) { c.enqueue(bytes.slice(0, 10)); }, cancel() { cancelled = true; } });
  const response = await handleVideoRange(request("bytes=0-1"), { fetch: async () => new Response(stream) });
  assert.equal((await response.arrayBuffer()).byteLength, 2);
  assert.equal(cancelled, true);
});

test("range acceptance rejects full responses and malformed partial responses", async () => {
  const partial = await handleVideoRange(request("bytes=0-31"), asset());
  assert.equal(await checkRangeResponse(partial, { start: 0, end: 31 }), 100);
  const invalid = await handleVideoRange(request("bytes=100-"), asset());
  assert.equal(await checkRangeResponse(invalid, { unsatisfiable: true, total: 100 }), 100);
  await assert.rejects(checkRangeResponse(new Response(bytes), { start: 0, end: 31 }), /Expected 206/);
  await assert.rejects(checkRangeResponse(new Response(bytes, { status: 206, headers: { "content-range": "bytes 0-31/100" } }), { start: 0, end: 31 }), /exceeds/);
});

test("staging export rejects sample routes and embedded references", (t) => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "mln-staging-test-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const content = { bulletins: [{ slug: "sample-only", title: "Sample Only", isDemo: true }] };
  writeFileSync(path.join(dir, "index.html"), "Approved content");
  assert.equal(assertNoReviewSamples(dir, content), 1);
  writeFileSync(path.join(dir, "index.html"), "See /bulletin/sample-only/");
  assert.throws(() => assertNoReviewSamples(dir, content), /Review sample content/);
});
