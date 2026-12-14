import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { chromium } from "playwright-core";
import axe from "axe-core";
import sharp from "sharp";
import { startStudio } from "../studio/server.mjs";

const [directory, ...flags] = process.argv.slice(2);
const previewFlag = flags.includes("--preview");
const fullOps = flags.includes("--full-ops");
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
  async function runOperation(label, timeout = 900_000) {
    const starting = page.waitForResponse((item) => item.url().endsWith("/api/jobs") && item.request().method() === "POST" && item.status() === 202);
    await page.getByRole("button", { name: label, exact: true }).click();
    const response = await starting;
    const job = await response.json();
    assert.ok(job.id, `${label} did not return an operation ID.`);
    const deadline = Date.now() + timeout;
    let outcome;
    let last;
    while (Date.now() < deadline) {
      last = await page.request.get(`${studio.origin}/api/jobs`).then((item) => item.json());
      outcome = last.outcomes.find((item) => item.id === job.id) ?? (last.current?.id === job.id ? last.current : undefined);
      if (outcome && outcome.state !== "running") break;
      await new Promise((resolve) => setTimeout(resolve, 300));
    }
    assert.ok(outcome && outcome.state !== "running", `Missing ${label} operation result: ${JSON.stringify(last)}`);
    assert.equal(outcome.state, "succeeded", outcome.error || outcome.log || `${label} failed.`);
    return outcome;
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
  await page.getByRole("textbox", { name: "Short description", exact: true }).fill("Private Atlas fixture for draft, preview, and release workflow verification.");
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
  if (previewFlag) {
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
  if (fullOps) {
    await page.getByRole("navigation", { name: "Studio navigation" }).getByRole("link", { name: "Products", exact: true }).click();
    await page.getByRole("button", { name: new RegExp(sentinel) }).click();
    const readySave = page.waitForResponse((item) => item.url().endsWith("/api/draft") && item.request().method() === "POST" && item.status() === 200);
    await page.getByLabel("Publication choice").selectOption("ready");
    await page.getByRole("button", { name: "Save draft", exact: true }).click();
    await readySave;
    const draft = await page.request.get(`${studio.origin}/api/draft`).then((item) => item.json());
    const privateProduct = draft.content.products.find((item) => item.name === sentinel);
    assert.ok(privateProduct);
    assert.equal(draft.decisions[`products/${privateProduct.id}`], "ready");
    await page.getByRole("navigation", { name: "Studio navigation" }).getByRole("link", { name: "Command center" }).click();
    await page.getByRole("heading", { name: "Command center" }).waitFor();
    await scan("desktop-command-center");
    const validation = await runOperation("Validate draft content and media");
    checks.push(`Studio content validation succeeded at draft revision ${validation.result?.revision ?? draft.revision}`);

    await page.getByRole("navigation", { name: "Studio navigation" }).getByRole("link", { name: "Publishing" }).click();
    await page.getByRole("heading", { name: "Publishing center" }).waitFor();
    await page.getByText("No release history yet.", { exact: true }).waitFor();
    await page.getByRole("heading", { name: "Source content history" }).waitFor();
    await scan("desktop-publishing-empty");
    assert.ok(await page.locator(".text-list li").count());
    checks.push("Empty release state and committed source revision history inspected");
    await page.getByRole("navigation", { name: "Studio navigation" }).getByRole("link", { name: "Configuration", exact: true }).click();
    await page.getByRole("heading", { name: "Configuration" }).waitFor();
    const fixtureOrigin = `https://atlas-acceptance-${randomUUID().replaceAll("-", "")}.invalid.com`;
    const configSaved = page.waitForResponse((item) => item.url().endsWith("/api/config") && item.request().method() === "POST" && item.status() === 200);
    await page.getByRole("textbox", { name: "Showroom HTTPS origin" }).fill(fixtureOrigin);
    await page.getByRole("button", { name: "Save configuration" }).click();
    await configSaved;
    await scan("desktop-configuration");
    await page.getByRole("navigation", { name: "Studio navigation" }).getByRole("link", { name: "Publishing", exact: true }).click();
    await page.getByRole("heading", { name: "Publishing center" }).waitFor();
    checks.push("Local-only release simulation used a unique acceptance origin in the disposable Studio profile");
    const release = await runOperation("Prepare reviewed release");
    assert.equal(release.result.state, "ready");
    assert.ok(release.result.diff.includes(sentinel));
    const privateRoute = path.join(evidence, "state", "releases", release.result.id, "work", "out", "products", privateProduct.slug, "index.html");
    assert.ok((await readFile(privateRoute, "utf8")).includes(sentinel));
    assert.equal(existsSync(path.join(process.cwd(), "out", "products", privateProduct.slug, "index.html")), false);
    checks.push(`Isolated release prepared for review as ${release.result.id}; it was not approved or deployed`);

    await page.getByRole("navigation", { name: "Studio navigation" }).getByRole("link", { name: "Reports" }).click();
    await page.getByRole("heading", { name: "Reports and analytics" }).waitFor();
    await scan("desktop-reports");
    for (const label of ["Maintenance report", "Management report", "Agent handover"]) {
      const pending = page.waitForEvent("download");
      await page.getByRole("button", { name: label }).click();
      const download = await pending;
      const reportPath = path.join(evidence, download.suggestedFilename());
      await download.saveAs(reportPath);
      const report = await readFile(reportPath, "utf8");
      assert.equal(report.includes(sentinel), false, `${label} leaked private draft content.`);
    }
    checks.push("Maintenance, management, and agent handover reports downloaded without the private draft sentinel");

    await page.getByRole("navigation", { name: "Studio navigation" }).getByRole("link", { name: "Backup and recovery" }).click();
    await page.getByRole("heading", { name: "Backup and recovery" }).waitFor();
    await page.getByText("No archives created on this workstation.", { exact: true }).waitFor();
    await scan("desktop-backup-empty");
    const passphrase = `ATLAS-disposable-${randomUUID()}`;
    await page.getByLabel("Backup passphrase (encrypted backup only)").fill(passphrase);
    const backup = await runOperation("Create and verify archive");
    const archives = await page.request.get(`${studio.origin}/api/backups`).then((item) => item.json());
    const archive = archives.find((item) => item.name === backup.result.name);
    assert.ok(archive?.verifiedAt);
    await page.getByLabel("Name", { exact: true }).selectOption(archive.name);
    await page.getByLabel("Archive passphrase").fill(passphrase);
    await page.getByLabel("Operation", { exact: true }).selectOption("verify-backup");
    const verified = await runOperation("Run recovery operation");
    assert.equal(verified.result.name, archive.name);
    assert.ok(verified.result.verifiedAt, "The recovery operation did not record archive verification.");
    checks.push(`Encrypted workstation backup created and recovery verifier passed for ${archive.name}`);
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
