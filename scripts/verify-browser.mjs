import assert from "node:assert/strict";
import { mkdir, readdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { chromium } from "playwright-core";
import axe from "axe-core";
import { exportDirectory, serveStatic } from "./serve-static.mjs";

const evidence = resolve(process.env.MLN_BROWSER_EVIDENCE_DIR ?? ".atlas/foundation/browser");
await mkdir(evidence, { recursive: true });
const site = await serveStatic();
const report = { layouts: [], scans: [], interactions: [] };
const problems = [];
const observe = (page, label) => {
  page.on("pageerror", (error) => problems.push(`${label}: ${error.message}`));
  page.on("console", (message) => {
    if (message.location().url === site.origin + "/missing-browser-page/" && message.text().includes("404")) return;
    if (message.type() === "error" || /content.security.policy/i.test(message.text())) {
      problems.push(`${label}: ${message.text()}`);
    }
  });
  page.on("response", (response) => {
    if (response.status() >= 400 && response.request().resourceType() !== "document") {
      problems.push(`${label}: ${response.status()} ${new URL(response.url()).pathname}`);
    }
  });
};

const open = async (page, route, status = 200) => {
  const response = await page.goto(site.origin + route, { waitUntil: "load" });
  assert.equal(response.status(), status, route);
  await page.evaluate(() => document.fonts.ready);
};

const focus = (locator) => locator.evaluate((element) => element === document.activeElement);
const interactions = async (browser) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, colorScheme: "dark",
    reducedMotion: "reduce", hasTouch: true, isMobile: true });
  observe(page, "interactions");
  await open(page, "/");
  await page.keyboard.press("Tab");
  assert.ok(await focus(page.getByRole("link", { name: "Skip to content" })));
  await page.keyboard.press("Enter");
  assert.ok(await focus(page.getByRole("main")));
  const mobile = page.getByRole("button", { name: "Open navigation menu" });
  await mobile.tap();
  await page.getByRole("navigation", { name: "Mobile primary navigation" }).waitFor();
  await page.getByRole("navigation", { name: "Mobile primary navigation" }).getByRole("link", { name: "About Us" }).focus();
  await page.keyboard.press("Escape");
  assert.ok(await focus(mobile));
  await mobile.tap();
  await page.getByRole("navigation", { name: "Mobile primary navigation" }).getByRole("link", { name: "About Us" }).tap();
  await page.waitForURL("**/about/");
  report.interactions.push("skip link, mobile touch, Escape, focus recovery, and navigation");

  const theme = page.getByRole("button", { name: "Toggle color theme" });
  await theme.click();
  await page.waitForFunction(() => document.documentElement.dataset.theme === "light");
  await page.reload({ waitUntil: "load" });
  assert.equal(await page.locator("html").getAttribute("data-theme"), "light");
  assert.ok(await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches));
  report.interactions.push("theme persists and reduced-motion media query applies");

  await open(page, "/");
  const videoTrigger = page.getByRole("button", { name: /open the modern life network video/iu });
  await videoTrigger.click();
  const videoDialog = page.getByRole("dialog");
  await videoDialog.waitFor();
  const clipButtons = videoDialog.getByRole("group", { name: "Choose a video" }).getByRole("button");
  for (const index of [0, 1, 2]) {
    if (index > 0) await clipButtons.nth(index).click();
    const source = await videoDialog.locator("video source").getAttribute("src");
    const video = videoDialog.locator("video");
    assert.ok(await video.evaluate((element) => element.controls), source);
    await video.evaluate((element) => { element.muted = true; return element.play(); });
    await video.evaluate((element) => element.pause());
  }
  await page.keyboard.press("Escape");
  await videoDialog.waitFor({ state: "hidden" });
  assert.ok(await focus(videoTrigger));
  report.interactions.push("three playable promo clips, native controls, dialog Escape, and focus recovery");

  await open(page, "/products/electric-current-correctors/");
  const gallery = page.getByRole("button", { name: /explore images/iu });
  await gallery.tap();
  const imageDialog = page.getByRole("dialog");
  await imageDialog.getByText(/image 1 of/iu).waitFor();
  await page.keyboard.press("ArrowRight");
  await imageDialog.getByText(/image 2 of/iu).waitFor();
  await imageDialog.getByRole("button", { name: "Zoom in" }).tap();
  await imageDialog.getByRole("button", { name: "Fit image" }).tap();
  await page.keyboard.press("Escape");
  await imageDialog.waitFor({ state: "hidden" });
  assert.ok(await focus(gallery));
  const shortlist = page.getByRole("button", { name: /save to shortlist/iu }).first();
  await shortlist.tap();
  assert.equal(await shortlist.getAttribute("aria-pressed"), "true");
  await open(page, "/products/shortlist/");
  await page.getByRole("button", { name: /remove/iu }).first().waitFor();
  report.interactions.push("gallery navigation, zoom, touch and keyboard dialog controls, and persisted shortlist");

  await open(page, "/products/compare/");
  const compareUrl = "/products/compare/";
  assert.ok(await page.locator(".silva-compare-mobile").first().isVisible(), "mobile comparison exposes its specifications");
  const desktop = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  observe(desktop, "desktop comparison");
  await open(desktop, compareUrl);
  assert.ok(await desktop.getByRole("table").isVisible(), "desktop comparison exposes its table");
  await desktop.close();
  const choice = page.getByRole("checkbox", { checked: true }).first();
  await choice.uncheck();
  assert.ok(new URL(page.url()).searchParams.has("items"), "comparison stores the shareable selection");
  await open(page, "/products/finder/");
  await page.getByLabel("Documented capacitance").selectOption({ label: "60 µF" });
  await page.getByRole("status").filter({ hasText: /match/iu }).waitFor();
  report.interactions.push("comparison table and URL state, finder filter");

  await open(page, "/search/");
  await page.getByRole("searchbox", { name: "Search the showroom" }).fill("VoltShield");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  assert.equal(new URL(page.url()).searchParams.get("q"), "VoltShield");
  assert.ok(await page.getByRole("link", { name: /voltshield/iu }).count());
  await page.getByRole("searchbox", { name: "Search the showroom" }).fill("foundation-impossible-result");
  await page.getByRole("status").filter({ hasText: /no results/iu }).waitFor();
  await open(page, "/bulletin/");
  if (await page.getByRole("searchbox", { name: /search announcements/iu }).count()) {
    await page.getByRole("searchbox", { name: /search announcements/iu }).fill("foundation-impossible-result");
    report.interactions.push("search with matches and empty results, and bulletin filter");
  } else {
    report.interactions.push("search with matches and empty results, and empty Bulletin Board");
  }
  await open(page, "/resources/");
  assert.ok(await page.getByRole("heading", { name: "Resource center" }).isVisible());
  await open(page, "/contact/");
  for (const link of await page.locator("main a[href^='https:']").all()) {
    const url = new URL(await link.getAttribute("href"));
    assert.ok(url.hostname && !url.username && !url.password, "external contact link uses a credential-free HTTPS URL");
  }
  await open(page, "/missing-browser-page/", 404);
  await page.getByRole("link", { name: "Return to homepage" }).click();
  await page.waitForURL(site.origin + "/");
  report.interactions.push("resource center, external link markup, and 404 recovery");
  await page.close();

  const noJs = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 320, height: 800 } });
  for (const route of ["/", "/products/electric-current-correctors/", "/about/", "/contact/"]) {
    await open(noJs, route);
    assert.ok(await noJs.getByRole("heading", { level: 1 }).isVisible(), route);
    assert.ok(await noJs.getByRole("main").isVisible(), route);
  }
  await noJs.close();
  report.interactions.push("core content at 320 px with JavaScript disabled");
};

let browser;
try {
  browser = await chromium.launch({ channel: process.env.MLN_BROWSER_CHANNEL || "chrome" });
  report.version = browser.version();
  const routes = (await readdir(exportDirectory, { recursive: true })).map((file) => file.replaceAll("\\", "/"))
    .filter((file) => /(?:^|\/)index\.html$/.test(file)).map((file) => "/" + file.slice(0, -"index.html".length)).sort();
  const widths = [320, 375, 390, 430, 768, 1024, 1280, 1440, 1920];
  for (const theme of ["light", "dark"]) {
    for (const width of widths) {
      const height = width > 430 ? 900 : 844;
      const page = await browser.newPage({ viewport: { width, height }, colorScheme: theme, reducedMotion: "reduce" });
      observe(page, `${width} ${theme}`);
      for (const route of routes) {
        await open(page, route);
        const metrics = await page.evaluate(() => ({
          h1: document.querySelectorAll("h1").length,
          theme: document.documentElement.dataset.theme,
          width: document.documentElement.scrollWidth,
        }));
        report.layouts.push({ requestedWidth: width, route, ...metrics });
        if (metrics.theme !== theme || metrics.h1 !== 1 || metrics.width > width) {
          problems.push(`Layout ${width}/${theme} ${route}: ${JSON.stringify(metrics)}`);
        }
        if ((width === 1440 && theme === "light") || (width === 390 && theme === "dark")) {
          if (["/", "/products/electric-current-correctors/", "/contact/"].includes(route)) {
            const screenshot = route.split("/").filter(Boolean).join("-") || "home";
            await page.screenshot({ path: join(evidence, `${width}-${theme}-${screenshot}.png`), animations: "disabled" });
          }
        }
        if ([390, 1440].includes(width)) {
          // Reading the tool as an evaluation expression avoids creating a page script under test.
          await page.evaluate(axe.source);
          const result = await page.evaluate(async () => globalThis.axe.run({
            runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"],
          }));
          report.scans.push({ route, width, theme, incomplete: result.incomplete.length,
            violations: result.violations.map(({ id, impact, nodes }) => ({
              id, impact, nodes: nodes.map(({ target, failureSummary }) => ({ target, failureSummary })),
            })),
          });
        }
      }
      await page.close();
    }
  }
  await interactions(browser);
} catch (error) {
  problems.push(error.stack);
} finally {
  await browser?.close();
  await site.close();
  const violations = report.scans.reduce((total, scan) => total + scan.violations.length, 0);
  await writeFile(join(evidence, "results.json"), JSON.stringify({ ...report, problems }, null, 2) + "\n");
  console.log(`Chromium ${report.version}: ${report.layouts.length} layouts, ${report.scans.length} axe scans, ${violations} violations, ${problems.length} browser errors or assertion failures.`);
  if (problems.length || violations) {
    for (const message of [...new Set(problems)].slice(0, 12)) console.error(message);
    process.exitCode = 1;
  }
}
