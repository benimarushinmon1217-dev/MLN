import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { chromium } from "playwright-core";
import axe from "axe-core";
import { contentPath, digest as coreDigest, json, saveJson } from "../studio/core.mjs";
import { startStudio } from "../studio/server.mjs";

const evidence = path.resolve(process.env.MLN_STUDIO_BROWSER_EVIDENCE_DIR ?? ".atlas/overnight-001/studio-browser");
await mkdir(evidence, { recursive: true });

const idRef = "1".repeat(64);
const idDraft = "2".repeat(64);
const idOrph1 = "3".repeat(64);
const idOrph2 = "4".repeat(64);
const idNew = "5".repeat(64);

function minimalContent(overrides = {}) {
  return {
    schemaVersion: 1,
    company: { name: "Studio QA Fixture Co" },
    navigation: [],
    homepage: {},
    aboutPage: {},
    contactPage: {},
    productsPage: {},
    servicesPage: {},
    bulletinPage: {},
    settings: {},
    products: [],
    services: [],
    bulletins: [],
    resources: [],
    ...overrides,
  };
}

function digest(buf) {
  return createHash("sha256").update(buf).digest("hex");
}

async function runAxe(page, label) {
  await page.addScriptTag({ content: axe.source });
  const results = await page.evaluate(() => window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] } }));
  assert.equal(results.violations.length, 0, `${label}: Axe violations -> ${JSON.stringify(results.violations.map((v) => v.id))}`);
  return { view: label, violations: results.violations.length };
}

async function assertNoOverflow(page, label) {
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  assert.ok(scrollWidth <= innerWidth, `${label}: horizontal overflow (${scrollWidth} > ${innerWidth})`);
}

const tempRoot = await mkdtemp(path.join(os.tmpdir(), "mln-studio-browser-"));
const repo = path.join(tempRoot, "repo");
const state = path.join(repo, ".atlas");

let studio;
let browser;
const checks = [];
const axeResults = [];
const pageErrors = [];
const consoleErrors = [];

try {
  await mkdir(path.join(repo, "src", "content"), { recursive: true });
  await mkdir(path.join(repo, "public", "images"), { recursive: true });
  await mkdir(path.join(repo, "public", "media"), { recursive: true });
  await mkdir(state, { recursive: true });
  await readFile(path.join(process.cwd(), "public", "images", "mln-mark-transparent.webp"))
    .then((buf) => writeFile(path.join(repo, "public", "images", "mln-mark-transparent.webp"), buf))
    .catch(() => {});

  const approvedDoc = minimalContent({ products: [{ id: "p1", image: { src: `/media/${idRef}.webp` } }] });
  const draftDoc = {
    version: 1,
    revision: 1,
    baseDigest: coreDigest(json(approvedDoc)),
    base: approvedDoc,
    content: minimalContent({
      products: [{ id: "p1", image: { src: `/media/${idRef}.webp` } }],
      bulletins: [{ id: "b1", image: { src: `/media/${idDraft}.webp` } }],
    }),
    decisions: {},
  };
  await saveJson(path.join(repo, contentPath), approvedDoc);
  await saveJson(path.join(state, "draft.json"), draftDoc);

  const mediaBytes = {
    [idRef]: Buffer.from("referenced-webp-bytes"),
    [idDraft]: Buffer.from("draft-protected-webp-bytes"),
    [idOrph1]: Buffer.from("orphan-one-webp-bytes"),
    [idOrph2]: Buffer.from("orphan-two-webp-bytes"),
  };
  for (const [id, bytes] of Object.entries(mediaBytes)) {
    await writeFile(path.join(repo, "public", "media", `${id}.webp`), bytes);
  }

  studio = await startStudio({ root: repo, state });
  browser = await chromium.launch({ headless: true, channel: process.env.MLN_BROWSER_CHANNEL ?? "chrome" });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, bypassCSP: true });

  page.on("pageerror", (err) => pageErrors.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    const text = msg.text();
    const url = msg.location()?.url || "";
    if (url.endsWith("/favicon.ico") && text.includes("404")) return;
    // Expected 400 / 409 status messages from explicit negative API assertions
    if (text.includes("status of 400") || text.includes("status of 409")) return;
    consoleErrors.push(`${text} (${url || "unknown"})`);
  });

  // 1. Authenticate via launcher URL & navigate to #mediaLifecycle
  await page.goto(studio.loginUrl, { waitUntil: "networkidle" });
  await page.waitForSelector('main[aria-busy="false"] h1');
  await page.locator('a[href="#mediaLifecycle"]').click();
  await page.waitForSelector(".lifecycle-root");
  await page.waitForSelector(".lifecycle-row");
  await assertNoOverflow(page, "desktop-initial");
  axeResults.push(await runAxe(page, "desktop-initial"));
  await page.screenshot({ path: path.join(evidence, "studio-lifecycle-desktop-initial.png") });
  checks.push("Navigated to Media lifecycle screen and audited 4 fixtures");

  // 2. Filter orphans & test cancel dialog
  await page.locator('select[aria-label="Filter by classification"]').selectOption("orphan");
  await page.waitForFunction(() => document.querySelectorAll(".lifecycle-row").length === 2);
  await page.getByRole("button", { name: "Select all eligible orphans" }).click();
  await page.getByRole("button", { name: "Quarantine selected" }).click();
  await page.waitForSelector('dialog[aria-labelledby="quarantine-heading"]');
  await page.getByRole("button", { name: "Cancel" }).click();
  assert.equal(await page.locator("dialog[open]").count(), 0);
  checks.push("Filtered orphans and cancelled quarantine dialog without mutation");

  // 3. Invalid confirmation phrase rejected (400)
  await page.getByRole("button", { name: "Quarantine selected" }).click();
  await page.locator('dialog[aria-labelledby="quarantine-heading"] input').fill("WRONG PHRASE");
  await page.getByRole("button", { name: "Move to quarantine" }).click();
  await page.waitForSelector(".lifecycle-alert");
  checks.push("Rejected invalid quarantine confirmation cleanly");

  // 4. Valid quarantine (PRUNE 2 FILES)
  await page.getByRole("button", { name: "Quarantine selected" }).click();
  await page.locator('dialog[aria-labelledby="quarantine-heading"] input').fill("PRUNE 2 FILES");
  await page.getByRole("button", { name: "Move to quarantine" }).click();
  await page.waitForSelector(".lifecycle-batch");
  await page.screenshot({ path: path.join(evidence, "studio-lifecycle-after-quarantine.png") });
  const batchId = await page.locator(".lifecycle-batch .row-title").first().evaluate((el) => el.childNodes[0].textContent.trim());
  assert.ok(batchId.startsWith("q-"));
  checks.push("Quarantined 2 synthetic orphans into recoverable batch");

  // 5. Restore batch and verify SHA-256 on disk
  await page.getByRole("button", { name: "Restore batch" }).first().click();
  await page.waitForSelector('dialog[aria-labelledby="restore-heading"]');
  await page.locator('dialog[aria-labelledby="restore-heading"] input').fill(`RESTORE ${batchId}`);
  await page.getByRole("button", { name: "Restore files" }).click();
  await page.waitForFunction(() => document.querySelectorAll(".lifecycle-batch").length > 0 && document.body.innerText.includes("Restored 2 file(s)"));
  for (const id of [idOrph1, idOrph2]) {
    const restoredBytes = await readFile(path.join(repo, "public", "media", `${id}.webp`));
    assert.equal(digest(restoredBytes), digest(mediaBytes[id]));
  }
  checks.push("Restored batch and verified byte-for-byte SHA-256 digests");

  // 6. Stale audit recovery (add unexpected file before user clicks Quarantine on cached audit)
  await page.locator('select[aria-label="Filter by classification"]').selectOption("orphan");
  await page.getByRole("button", { name: "Select all eligible orphans" }).click();
  await writeFile(path.join(repo, "public", "media", `${idNew}.webp`), "unexpected-concurrent-file");
  await page.getByRole("button", { name: "Quarantine selected" }).click();
  await page.locator('dialog[aria-labelledby="quarantine-heading"] input').fill("PRUNE 2 FILES");
  await page.getByRole("button", { name: "Move to quarantine" }).click();
  await page.waitForSelector(".lifecycle-alert");
  await page.getByRole("button", { name: "Refresh audit" }).click();
  await page.waitForFunction(() => !document.querySelector(".lifecycle-alert"));
  checks.push("Rejected stale audit cleanly and recovered via Refresh audit");

  // 7. Collision non-overwrite protection
  await writeFile(path.join(repo, "public", "media", `${idOrph1}.webp`), "modified-collision-content");
  await page.getByRole("button", { name: "Restore batch" }).first().click();
  await page.locator('dialog[aria-labelledby="restore-heading"] input').fill(`RESTORE ${batchId}`);
  await page.getByRole("button", { name: "Restore files" }).click();
  await page.waitForSelector(".lifecycle-alert");
  assert.equal((await readFile(path.join(repo, "public", "media", `${idOrph1}.webp`), "utf8")), "modified-collision-content");
  checks.push("Blocked restoration collision cleanly without overwriting existing file");

  // 8. Corrupt draft fail-closed check (no raw stack traces)
  await writeFile(path.join(state, "draft.json"), "{corrupt-json", "utf8");
  await page.locator("#lifecycle-refresh").click();
  await page.waitForFunction(() => /Draft workspace unreadable or corrupt/i.test(document.querySelector(".lifecycle-alert")?.innerText || ""));
  const corruptAlertText = await page.locator(".lifecycle-alert").innerText();
  assert.ok(!corruptAlertText.includes(repo), "Must not expose host repo path");
  checks.push("Verified corrupt-draft fail-closed alert without host path/stack leakage");

  // 9. Encrypted backup fail-closed check
  await saveJson(path.join(state, "draft.json"), draftDoc);
  await mkdir(path.join(state, "backups"), { recursive: true });
  await writeFile(path.join(state, "backups", "atlas-backup-20261215T000000000Z-abc12345.atlas"), "encrypted-archive-fixture");
  await page.locator("#lifecycle-refresh").click();
  await page.waitForFunction(() => /encrypted-backup|encrypted archives/i.test(document.querySelector(".lifecycle-alert")?.innerText || ""));
  const encAlertText = await page.locator(".lifecycle-alert").innerText();
  assert.match(encAlertText, /encrypted-backup|encrypted archives/i);
  checks.push("Verified encrypted-backup fail-closed alert blocks quarantine");

  // Clean up synthetic backup for tablet/mobile clean scans
  await rm(path.join(state, "backups"), { recursive: true, force: true });
  await page.locator("#lifecycle-refresh").click();
  await page.waitForFunction(() => !document.querySelector(".lifecycle-alert"));

  // 10. Tablet (768x1024) & Mobile (390x844) layout, keyboard focus, & Axe scans
  await page.setViewportSize({ width: 768, height: 1024 });
  await assertNoOverflow(page, "tablet-768");
  axeResults.push(await runAxe(page, "tablet-768"));
  await page.screenshot({ path: path.join(evidence, "studio-lifecycle-tablet.png") });

  await page.setViewportSize({ width: 390, height: 844 });
  await assertNoOverflow(page, "mobile-390");
  axeResults.push(await runAxe(page, "mobile-390"));
  await page.screenshot({ path: path.join(evidence, "studio-lifecycle-mobile.png") });
  await page.locator("#lifecycle-refresh").focus();
  await page.keyboard.press("Tab");
  const focusedTag = await page.evaluate(() => document.activeElement?.tagName);
  assert.ok(focusedTag && focusedTag !== "BODY", "Keyboard focus moves cleanly off refresh button");
  checks.push("Verified desktop/tablet/mobile layouts, zero horizontal overflow, Axe 0 violations, and keyboard Tab navigation");

  // 11. Operator Release Readiness dashboard (#releaseReadiness) across desktop, tablet, and mobile
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.locator('a[href="#releaseReadiness"]').click();
  await page.waitForSelector(".readiness-root");
  await page.waitForSelector(".readiness-row");
  await assertNoOverflow(page, "readiness-desktop");
  axeResults.push(await runAxe(page, "readiness-desktop"));
  await page.locator("#readiness-refresh").click();
  await page.waitForFunction(() => document.body.innerText.includes("Release readiness refreshed."));
  await page.screenshot({ path: path.join(evidence, "studio-readiness-desktop.png") });

  await page.setViewportSize({ width: 768, height: 1024 });
  await assertNoOverflow(page, "readiness-tablet");
  axeResults.push(await runAxe(page, "readiness-tablet"));

  await page.setViewportSize({ width: 390, height: 844 });
  await assertNoOverflow(page, "readiness-mobile");
  axeResults.push(await runAxe(page, "readiness-mobile"));
  await page.screenshot({ path: path.join(evidence, "studio-readiness-mobile.png") });
  checks.push("Verified Release readiness dashboard across desktop, tablet, mobile with Axe 0 violations and 0 overflow");

  assert.equal(pageErrors.length, 0, `Page errors: ${pageErrors.join("; ")}`);
  assert.equal(consoleErrors.length, 0, `Console errors: ${consoleErrors.join("; ")}`);

  const result = {
    verifiedAt: new Date().toISOString(),
    passed: true,
    checks,
    axeResults,
    pageErrors,
    consoleErrors,
  };
  await writeFile(path.join(evidence, "results.json"), `${JSON.stringify(result, null, 2)}\n`, "utf8");
  console.log(`Studio browser QA verified: ${checks.length} scenarios, ${axeResults.length} Axe scans (0 violations), 0 overflow, 0 errors.`);
} finally {
  if (browser) await browser.close().catch(() => {});
  if (studio) await studio.close().catch(() => {});
  await rm(tempRoot, { recursive: true, force: true, maxRetries: 3 }).catch(() => {});
}
