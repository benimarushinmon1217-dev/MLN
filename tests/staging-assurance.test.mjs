import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { handleVideoRange as handleRange, parseByteRange } from "../hosting/pages-range/range.mjs";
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
