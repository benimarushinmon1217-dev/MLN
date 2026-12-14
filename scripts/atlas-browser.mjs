import { mkdir, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import axe from "axe-core";
import { serveDirectory } from "../studio/static.mjs";

const [exportPath, evidencePath, ...extraRoutes] = process.argv.slice(2);
if (!exportPath || !evidencePath) throw new Error("Usage: node scripts/atlas-browser.mjs <export> <evidence> [routes...]");

const routes = ["/", "/about/", "/products/", "/products/electric-current-correctors/", "/products/cardiovolt-food-supplement/",
  "/services/", "/bulletin/", "/contact/", ...extraRoutes];
const browsers = [process.env.ATLAS_BROWSER, ...[process.env.PROGRAMFILES, process.env["PROGRAMFILES(X86)"]].filter(Boolean)
  .flatMap((directory) => [path.join(directory, "Google/Chrome/Application/chrome.exe"), path.join(directory, "Microsoft/Edge/Application/msedge.exe")])];
const executablePath = browsers.find((file) => file && existsSync(file));
await mkdir(evidencePath, { recursive: true });
const site = await serveDirectory(path.resolve(exportPath));
let browser;
const results = [];
const interactions = [];
try {
  browser = await chromium.launch({ ...(executablePath ? { executablePath } : {}), headless: true });
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    for (const theme of ["light", "dark"]) {
      const context = await browser.newContext({ viewport, colorScheme: theme, reducedMotion: "reduce", serviceWorkers: "block" });
      await context.addInitScript(() => {
        window.__atlasMetrics = { lcp: null, cls: 0, longTasks: 0 };
        new PerformanceObserver((list) => {
          const entry = list.getEntries().at(-1);
          if (entry) window.__atlasMetrics.lcp = entry.startTime;
        }).observe({ type: "largest-contentful-paint", buffered: true });
        new PerformanceObserver((list) => {
          window.__atlasMetrics.cls += list.getEntries().filter((entry) => !entry.hadRecentInput).reduce((total, entry) => total + entry.value, 0);
        }).observe({ type: "layout-shift", buffered: true });
        new PerformanceObserver((list) => {
          window.__atlasMetrics.longTasks += list.getEntries().reduce((total, entry) => total + Math.max(0, entry.duration - 50), 0);
        }).observe({ type: "longtask", buffered: true });
      });
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      for (const route of routes) {
        errors.length = 0;
        const response = await page.goto(site.origin + route, { waitUntil: "load" });
        await page.locator("main").waitFor();
        await page.evaluate(() => document.fonts.ready);
        await page.screenshot({ path: path.join(evidencePath, `${viewport.width}-${theme}-${route.split("/").filter(Boolean).join("-") || "home"}.png`), animations: "disabled" });
        const metrics = await page.evaluate(() => ({ ...window.__atlasMetrics, title: document.title,
          overflow: document.documentElement.scrollWidth - innerWidth,
          bytes: performance.getEntriesByType("resource").reduce((bytes, entry) => bytes + entry.transferSize, 0) }));
        // Activate below-the-fold cinematic sections before contrast analysis so axe
        // reads their rendered background instead of the initial page canvas.
        await page.locator(".site-footer").scrollIntoViewIfNeeded();
        await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        await page.evaluate(axe.source);
        const violations = await page.evaluate(async () => (await window.axe.run({ runOnly: ["wcag2a", "wcag2aa", "wcag21aa"] })).violations
          .map(({ id, impact, nodes }) => ({ id, impact, targets: nodes.map((item) => item.target) })));
        results.push({ route, viewport: viewport.width, theme, status: response.status(), metrics, violations, errors: [...errors] });
        await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
      }
      await context.close();
    }
  }
  const noScript = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  const page = await noScript.newPage();
  for (const route of routes) {
    assert.equal((await page.goto(site.origin + route)).status(), 200);
    assert.ok((await page.locator("main").innerText()).length > 30);
  }
  await noScript.close();
  assert.equal((await fetch(`${site.origin}/missing-atlas-route/`)).status, 404);
  assert.equal((await fetch(`${site.origin}/products`, { redirect: "manual" })).status, 308);
  assert.ok(results.every((item) => item.status === 200));
  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: "light", reducedMotion: "reduce" });
  const mobilePage = await mobile.newPage();
  await mobilePage.goto(`${site.origin}/`);
  const mobileMenu = mobilePage.getByRole("button", { name: "Open navigation menu" });
  if (await mobileMenu.count()) {
    await mobileMenu.focus();
    await mobilePage.keyboard.press("Enter");
    const menu = mobilePage.getByRole("navigation", { name: "Mobile primary navigation" });
    await menu.waitFor();
    await menu.getByRole("link", { name: "Products", exact: true }).click();
    await mobilePage.waitForURL("**/products/");
    interactions.push("Mobile navigation opened by keyboard and reached the product catalog.");
  }
  const theme = mobilePage.getByRole("button", { name: "Toggle color theme" });
  if (await theme.count()) {
    await theme.click();
    await mobilePage.waitForFunction(() => document.documentElement.dataset.theme === "dark");
    await mobilePage.reload();
    await mobilePage.waitForFunction(() => document.documentElement.dataset.theme === "dark");
    interactions.push("Theme switching persisted after a direct reload.");
  }
  if (routes.includes("/search/")) {
    await mobilePage.goto(`${site.origin}/search/`);
    const query = mobilePage.getByRole("searchbox").first();
    await query.fill("60uF");
    await mobilePage.getByRole("link", { name: /60.*[µμu]F/i }).first().waitFor();
    interactions.push("Public search found the documented 60 µF VoltShield variant.");
  }
  await mobile.close();
} finally {
  await writeFile(path.join(evidencePath, "browser-results.json"), JSON.stringify(results, null, 2));
  await writeFile(path.join(evidencePath, "browser-interactions.json"), JSON.stringify(interactions, null, 2));
  await browser?.close();
  await site.close();
}
console.log(`${results.length} captures. ${results.filter((item) => item.errors.length).length} with JavaScript errors, ${results.filter((item) => item.violations.length).length} with axe findings. No-JavaScript routes and 404 verified.`);
