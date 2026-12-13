import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import { chromium } from "playwright-core";
import { command } from "../studio/core.mjs";
import { listen, serveDirectory } from "../studio/static.mjs";

const [exportDirectory, evidenceDirectory, ...paths] = process.argv.slice(2);
const script = process.env.ATLAS_LIGHTHOUSE_CLI;
if (!exportDirectory || !evidenceDirectory || !script || !path.isAbsolute(script)) {
  throw new Error("Set ATLAS_LIGHTHOUSE_CLI to a pinned Lighthouse CLI entry point and pass the export and evidence directories.");
}
const routes = paths.length ? paths : ["/", "/products/", "/products/electric-current-correctors/"];
const chrome = process.env.CHROME_PATH ?? [process.env.ProgramFiles, process.env["ProgramFiles(x86)"]].filter(Boolean)
  .flatMap((root) => [path.join(root, "Google/Chrome/Application/chrome.exe"), path.join(root, "Microsoft/Edge/Application/msedge.exe")]).find(existsSync);
await mkdir(evidenceDirectory, { recursive: true });
const show = await serveDirectory(path.resolve(exportDirectory));
const output = [];
const temporary = await mkdtemp(path.join(path.resolve(evidenceDirectory), "chrome-profile-"));
const openPort = createServer();
const debugging = new URL(await listen(openPort));
await new Promise((resolve) => openPort.close(resolve));
let context;
try {
  context = await chromium.launchPersistentContext(temporary, { ...(chrome ? { executablePath: chrome } : {}),
    headless: true, args: [`--remote-debugging-port=${debugging.port}`] });
  const probe = await fetch(`${debugging.origin}/json/version`, { signal: AbortSignal.timeout(10000) });
  if (!probe.ok) throw new Error(`Chromium did not open its local debugging endpoint (${probe.status}).`);
  for (const route of routes) {
    if (!/^\/(?!\/)[a-z0-9/-]*$/.test(route)) throw new Error("Use an exported local route.");
    const attempts = [];
    for (let trial = 1; trial <= 3; trial++) {
      const label = route.split("/").filter(Boolean).join("-") || "home";
      const file = path.resolve(evidenceDirectory, `${label}-${trial}.json`);
      await command(process.execPath, [script, `${show.origin}${route}`, "--quiet", "--only-categories=performance", "--output=json", `--output-path=${file}`,
        `--port=${debugging.port}`, "--hostname=127.0.0.1", "--throttling-method=simulate", "--max-wait-for-load=45000"], { timeout: 120_000 });
      const result = JSON.parse(await readFile(file, "utf8"));
      const metric = (key) => result.audits[key].numericValue;
      attempts.push({ version: result.lighthouseVersion, score: Math.round(result.categories.performance.score * 100),
        lcp: Math.round(metric("largest-contentful-paint")), cls: metric("cumulative-layout-shift"), tbt: Math.round(metric("total-blocking-time")), transfer: metric("total-byte-weight") });
    }
    const median = (metric) => attempts.map((item) => item[metric]).sort((a, b) => a - b)[1];
    output.push({ route, attempts, median: Object.fromEntries(["score", "lcp", "cls", "tbt", "transfer"].map((metric) => [metric, median(metric)])) });
    console.log(route, output.at(-1).median);
  }
} finally {
  await writeFile(path.join(evidenceDirectory, "lighthouse-summary.json"), JSON.stringify(output, null, 2));
  await context?.close();
  await rm(temporary, { recursive: true, force: true, maxRetries: 3 });
  await show.close();
}
