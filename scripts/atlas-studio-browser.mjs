import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright-core";
import axe from "axe-core";
import sharp from "sharp";
import { startStudio } from "../studio/server.mjs";

const [directory, previewFlag] = process.argv.slice(2);
if (!directory) throw new Error("Usage: node scripts/atlas-studio-browser.mjs <evidence-directory> [--preview]");
const evidence = path.resolve(directory);
await mkdir(evidence, { recursive: true });
const location = [process.env.ATLAS_BROWSER, ...[process.env.PROGRAMFILES, process.env["PROGRAMFILES(X86)"]].filter(Boolean)
  .flatMap((item) => [path.join(item, "Google/Chrome/Application/chrome.exe"), path.join(item, "Microsoft/Edge/Application/msedge.exe")])].find((file) => file && existsSync(file));
const studio = await startStudio({ state: path.join(evidence, "state") });
const errors = [];
const checks = [];
const accessibility = [];
let browser;
try {
  browser = await chromium.launch({ ...(location ? { executablePath: location } : {}), headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 920 }, acceptDownloads: true });
  const page = await context.newPage();
  page.on("pageerror", (error) => errors.push(error.message));
  async function scan(screen) {
    await page.evaluate(axe.source);
    const findings = await page.evaluate(async () => (await window.axe.run({ runOnly: ["wcag2a", "wcag2aa", "wcag21aa"] })).violations
      .map(({ id, impact, nodes }) => ({ id, impact, targets: nodes.map((item) => item.target) })));
    accessibility.push({ screen, findings });
    await page.screenshot({ path: path.join(evidence, `${screen}.png`), animations: "disabled" });
  }
  const noSession = await page.goto(studio.origin);
  assert.equal(noSession.status(), 401);
  await page.goto(studio.loginUrl);
  await page.getByRole("heading", { name: "Workspace overview" }).waitFor();
  assert.equal((await page.request.get(studio.loginUrl, { maxRedirects: 0 })).status(), 401);
  checks.push("Loopback session and one-use launch grant verified");
  await scan("desktop-overview");
  await page.getByRole("navigation", { name: "Studio navigation" }).getByRole("link", { name: "Products", exact: true }).click();
  await page.getByRole("button", { name: "Duplicate record" }).click();
  await page.locator('input[name="id"][value*="-copy-"]').waitFor();
  const sentinel = "ATLAS_BROWSER_PRIVATE_5b7b";
  const saved = page.waitForResponse((item) => item.url().endsWith("/api/draft") && item.request().method() === "POST" && item.status() === 200);
  await page.getByRole("textbox", { name: "Name", exact: true }).fill(sentinel);
  assert.ok((await (await saved).json()).content.products.some((item) => item.name === sentinel));
  await page.reload();
  await page.getByRole("button", { name: new RegExp(sentinel) }).click();
  await page.waitForFunction((name) => document.querySelector('input[name="name"]')?.value === name, sentinel);
  assert.equal(await page.getByLabel("Publication choice").inputValue(), "draft");
  checks.push("Product duplication, autosave, reload, and private lifecycle verified");
  await scan("desktop-products");
  await page.getByRole("navigation", { name: "Studio navigation" }).getByRole("link", { name: "Media library" }).click();
  const png = await sharp({ create: { width: 40, height: 30, channels: 3, background: "#3399cc" } }).png().toBuffer();
  await page.getByLabel("File", { exact: true }).setInputFiles({ name: "atlas-browser-fixture.png", mimeType: "image/png", buffer: png });
  await page.getByRole("textbox", { name: "Alternative text", exact: true }).fill("Blue privacy test tile");
  await Promise.all([page.waitForResponse((item) => item.url().endsWith("/api/media") && item.request().method() === "POST" && item.status() === 201),
    page.getByRole("button", { name: "Store private media" }).click()]);
  await page.locator(".row-title").filter({ hasText: "atlas-browser-fixture.png" }).waitFor();
  await scan("desktop-media");
  checks.push("Image upload, optimized library record and preview verified");
  await page.getByRole("navigation", { name: "Studio navigation" }).getByRole("link", { name: "Marketing", exact: true }).click();
  await page.getByRole("textbox", { name: "Source", exact: true }).fill("newsletter");
  await page.getByRole("textbox", { name: "Medium", exact: true }).fill("email");
  await page.getByRole("textbox", { name: "Campaign", exact: true }).fill("atlas-test");
  await page.getByRole("button", { name: "Generate campaign URL" }).click();
  await page.getByText(/utm_campaign=atlas-test/).waitFor();
  await page.getByLabel("Asset", { exact: true }).selectOption("qr");
  const assetRequest = page.waitForResponse((item) => new URL(item.url()).pathname === "/api/marketing" && item.request().method() === "POST");
  const pendingDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download asset" }).click();
  const assetResponse = await assetRequest;
  assert.equal(assetResponse.status(), 200, await assetResponse.text());
  const download = await pendingDownload;
  assert.match(download.suggestedFilename(), /\.png$/);
  checks.push("Campaign URL and QR image download verified");
  if (previewFlag === "--preview") {
    await page.getByRole("navigation", { name: "Studio navigation" }).getByRole("link", { name: "Website preview" }).click();
    await page.getByRole("button", { name: "Build draft preview" }).click();
    const completed = await page.waitForResponse(async (response) => {
      if (!response.url().endsWith("/api/jobs") || response.request().method() !== "GET") return false;
      const data = await response.json();
      return !data.current && data.outcomes.some((item) => item.operation === "draft-preview");
    }, { timeout: 420_000 });
    const previewJob = (await completed.json()).outcomes.find((item) => item.operation === "draft-preview");
    assert.equal(previewJob.state, "succeeded", previewJob.error);
    await page.frameLocator("iframe").locator("main").waitFor({ timeout: 420_000 });
    await page.getByLabel("Viewport").selectOption("phone");
    await page.locator("iframe.phone").waitFor();
    await scan("desktop-private-preview");
    checks.push("Actual private showroom rendered with mobile sizing through the Studio iframe");
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${studio.origin}/#overview`);
  await page.getByRole("heading", { name: "Workspace overview" }).waitFor();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  assert.equal(overflow, 0);
  await page.keyboard.press("Tab");
  await scan("mobile-overview");
  checks.push("Mobile viewport without horizontal overflow and keyboard focus exercised");
  assert.deepEqual(errors, []);
  assert.deepEqual(accessibility.flatMap((item) => item.findings), []);
  await context.close();
} finally {
  await writeFile(path.join(evidence, "studio-results.json"), JSON.stringify({ checks, accessibility, errors }, null, 2));
  await browser?.close();
  await studio.close();
}
console.log(checks.join("\n"));
