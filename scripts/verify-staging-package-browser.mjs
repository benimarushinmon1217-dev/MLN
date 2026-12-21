import assert from "node:assert/strict";
import { createReadStream, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import path from "node:path";
import { chromium } from "playwright-core";
import { videoManifest } from "../hosting/pages-range/video-manifest.mjs";
import { assertPagesRangePackage } from "./package-pages-range.mjs";

assert.ok(process.argv[2], "Provide the staging candidate artifact directory.");
const directory = path.resolve(process.argv[2]);
assertPagesRangePackage(directory);
const source = readFileSync(path.join(directory, "_worker.js"));
const worker = (await import("data:text/javascript;base64," + source.toString("base64"))).default;
const tasks = [];
const assets = {
  async fetch(request) {
    const entry = videoManifest[new URL(request.url).pathname];
    if (!entry || !["GET", "HEAD"].includes(request.method)) return new Response(null, { status: 404 });
    const headers = { "content-type": "video/mp4", etag: '"' + entry.sha256 + '"',
      "cache-control": "public, max-age=60", "x-content-type-options": "nosniff" };
    const file = path.join(directory, new URL(request.url).pathname.slice(1));
    return new Response(request.method === "HEAD" ? null : Readable.toWeb(createReadStream(file)), { headers });
  },
};
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://127.0.0.1");
    if (url.pathname === "/") {
      res.writeHead(200, { "content-type": "text/html" });
      res.end("<!doctype html><title>Local video acceptance</title><video controls muted playsinline></video>");
      return;
    }
    const request = new Request(url, { method: req.method, headers: req.headers });
    const response = await worker.fetch(request, { ASSETS: assets }, { waitUntil: (task) => tasks.push(task) });
    res.writeHead(response.status, Object.fromEntries(response.headers));
    if (req.method === "HEAD" || !response.body) res.end();
    else await pipeline(Readable.fromWeb(response.body), res);
  } catch {
    res.destroy();
  }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const origin = "http://127.0.0.1:" + server.address().port;
let browser;
const results = [];
try {
  browser = await chromium.launch({ channel: process.env.MLN_BROWSER_CHANNEL || "chrome", headless: true });
  const page = await browser.newPage();
  await page.goto(origin);
  for (const [url, entry] of Object.entries(videoManifest)) {
    const bytes = readFileSync(path.join(directory, url.slice(1)));
    const request = (headers, method = "GET") => fetch(origin + url, { method, headers, signal: AbortSignal.timeout(20000) });
    const head = await request({}, "HEAD");
    assert.equal(head.status, 200);
    assert.equal(head.headers.get("content-type"), "video/mp4");
    const middle = Math.floor(entry.bytes / 2);
    for (const [range, start, end] of [
      ["bytes=0-31", 0, 31], ["bytes=" + middle + "-" + (middle + 31), middle, middle + 31],
      ["bytes=-32", entry.bytes - 32, entry.bytes - 1],
    ]) {
      const response = await request({ range });
      assert.equal(response.status, 206);
      assert.equal(response.headers.get("content-range"), "bytes " + start + "-" + end + "/" + entry.bytes);
      assert.equal(response.headers.get("content-length"), "32");
      assert.equal(response.headers.get("x-content-type-options"), "nosniff");
      assert.deepEqual(Buffer.from(await response.arrayBuffer()), bytes.subarray(start, end + 1));
    }
    const invalid = await request({ range: "bytes=" + entry.bytes + "-" });
    assert.equal(invalid.status, 416);
    assert.equal(invalid.headers.get("content-range"), "bytes */" + entry.bytes);
    assert.equal((await invalid.arrayBuffer()).byteLength, 0);
    const mismatch = await request({ range: "bytes=0-31", "if-range": '"old"' });
    assert.equal(mismatch.status, 200);
    assert.deepEqual(Buffer.from(await mismatch.arrayBuffer()), bytes);
    const malformed = await request({ range: "bytes=0-1,4-5" });
    assert.equal(malformed.status, 200);
    await malformed.body.cancel();
    await page.evaluate(async (url) => {
      const video = document.querySelector("video");
      video.src = url;
      video.muted = true;
      await video.play();
    }, url);
    await page.waitForFunction(() => document.querySelector("video").currentTime > 0, null, { timeout: 20000 });
    await page.evaluate(() => {
      const video = document.querySelector("video");
      video.currentTime = video.duration * 0.65;
    });
    await page.waitForFunction(() => {
      const video = document.querySelector("video");
      return !video.seeking && !video.paused && video.currentTime > video.duration * 0.65;
    }, null, { timeout: 20000 });
    results.push({ url, bytes: entry.bytes, range: "pass", invalid: "pass", playback: "pass", seek: "pass" });
  }
  assert.equal((await fetch(origin + "/private.mp4", { headers: { range: "bytes=0-1" } })).status, 404);
  console.log(JSON.stringify({ browser: browser.version(), binding: "local simulation", results }, null, 2));
} finally {
  await browser?.close();
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
  await Promise.allSettled(tasks);
}
