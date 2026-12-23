import { writeFile } from "node:fs/promises";
import { chromium } from "playwright-core";
import content from "../src/content/approved.json" with { type: "json" };
import { serveStatic } from "./serve-static.mjs";

const routes = ["/", "/products/", ...["VoltShield", "CardioVolt"].map((name) =>
  "/products/" + content.products.find((product) => product.name.toLowerCase().startsWith(name.toLowerCase())).slug + "/"),
  "/services/", "/bulletin/"];
const trials = 3;
const settleMs = 1500;
const site = await serveStatic({ directory: process.env.MLN_PERFORMANCE_EXPORT_DIR });
let browser;
try {
  browser = await chromium.launch({ channel: process.env.MLN_BROWSER_CHANNEL || "chrome" });
  const results = [];
  for (const route of routes) {
    const samples = [];
    for (let run = 0; run < trials; run++) {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
      try {
        await context.route("**/*", (request) => new URL(request.request().url()).origin === site.origin ? request.continue() : request.abort());
        await context.addInitScript(() => {
          const metrics = { lcp: null, cls: 0, longTasks: 0, longTaskMs: 0 };
          window.mlnPerformance = metrics;
          let sessionStart = 0, lastShift = 0, sessionScore = 0;
          new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) metrics.lcp = entry.startTime;
          }).observe({ type: "largest-contentful-paint", buffered: true });
          new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
              if (entry.hadRecentInput) continue;
              if (!sessionStart || entry.startTime - lastShift > 1000 || entry.startTime - sessionStart > 5000) {
                sessionStart = entry.startTime;
                sessionScore = 0;
              }
              sessionScore += entry.value;
              lastShift = entry.startTime;
              metrics.cls = Math.max(metrics.cls, sessionScore);
            }
          }).observe({ type: "layout-shift", buffered: true });
          new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
              metrics.longTasks++;
              metrics.longTaskMs += entry.duration;
            }
          }).observe({ type: "longtask", buffered: true });
        });
        const page = await context.newPage();
        const cdp = await context.newCDPSession(page);
        await cdp.send("Network.enable");
        const requests = new Map();
        cdp.on("Network.requestWillBeSent", ({ requestId, request, type }) => {
          requests.set(requestId, { path: new URL(request.url).pathname, type, bytes: 0, finished: false });
        });
        cdp.on("Network.responseReceived", ({ requestId, response, type }) => {
          const item = requests.get(requestId);
          if (item) { item.type = type; item.bytes = response.encodedDataLength || 0; }
        });
        cdp.on("Network.dataReceived", ({ requestId, encodedDataLength }) => {
          const item = requests.get(requestId);
          if (item) item.bytes += encodedDataLength;
        });
        cdp.on("Network.loadingFinished", ({ requestId, encodedDataLength }) => {
          const item = requests.get(requestId);
          if (item) { item.bytes = encodedDataLength; item.finished = true; }
        });
        const response = await page.goto(site.origin + route, { waitUntil: "load" });
        if (response.status() !== 200) throw new Error("Page failed: " + route);
        await page.waitForTimeout(settleMs);
        const timings = await page.evaluate(() => {
          const nav = performance.getEntriesByType("navigation")[0];
          const fcp = performance.getEntriesByName("first-contentful-paint")[0];
          return { ...window.mlnPerformance, fcp: fcp?.startTime ?? null,
            domContentLoaded: nav.domContentLoadedEventEnd, load: nav.loadEventEnd };
        });
        const transfers = [...requests.values()];
        const bytes = { Script: 0, Image: 0, Media: 0, Stylesheet: 0, Font: 0, Other: 0 };
        for (const item of transfers) bytes[Object.hasOwn(bytes, item.type) ? item.type : "Other"] += item.bytes;
        samples.push({ ...timings, requests: transfers.length, unfinished: transfers.filter((item) => !item.finished).length,
          bytes, background: transfers.filter((item) => ["Fetch", "XHR"].includes(item.type) || !item.finished), largest: transfers.sort((a, b) => b.bytes - a.bytes).slice(0, 8) });
      } finally {
        await context.close();
      }
    }
    const median = (values) => values.filter((value) => value !== null).sort((a, b) => a - b)[Math.floor(values.filter((value) => value !== null).length / 2)] ?? null;
    const summary = Object.fromEntries(["lcp", "cls", "fcp", "domContentLoaded", "load", "longTasks", "longTaskMs", "requests", "unfinished"]
      .map((key) => [key, median(samples.map((sample) => sample[key]))]));
    summary.bytes = Object.fromEntries(Object.keys(samples[0].bytes).map((key) => [key, median(samples.map((sample) => sample.bytes[key]))]));
    results.push({ route, summary, samples });
    console.log(JSON.stringify({ route, ...summary }));
  }
  const report = { date: new Date().toISOString(), browser: browser.version(), viewport: "1440x900",
    trials, settleMs, conditions: "Local static server, cold browser context per run, external requests blocked, no interaction", results };
  if (process.argv[2]) await writeFile(process.argv[2], JSON.stringify(report, null, 2) + "\n");
} finally {
  await browser?.close();
  await site.close();
}