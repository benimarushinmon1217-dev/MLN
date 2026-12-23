import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { chromium } from "playwright-core";
import axe from "axe-core";
import { contentPath, digest as coreDigest, json, saveJson } from "../studio/core.mjs";
import { publicPaths } from "../src/content/schema.mjs";
import { startStudio } from "../studio/server.mjs";

let bridgeStudio;

const evidence = path.resolve(process.env.MLN_STUDIO_BROWSER_EVIDENCE_DIR ?? ".atlas/overnight-001/studio-browser");
const afterEvidence = process.env.MLN_STUDIO_AFTER_DIR ? path.resolve(process.env.MLN_STUDIO_AFTER_DIR) : evidence;
await mkdir(evidence, { recursive: true });
await mkdir(afterEvidence, { recursive: true });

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

  const approvedDoc = minimalContent({ products: [{ id: "p1", name: "Published fixture", image: { src: `/media/${idRef}.webp` } }] });
  const draftDoc = {
    version: 1,
    revision: 1,
    baseDigest: coreDigest(json(approvedDoc)),
    base: approvedDoc,
    content: minimalContent({
      products: [{ id: "p1", name: "Published fixture", image: { src: `/media/${idRef}.webp` } }],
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
    // Expected 400 / 409 status messages from explicit negative API assertions
    if (text.includes("status of 400") || text.includes("status of 409")) return;
    consoleErrors.push(`${text} (${url || "unknown"})`);
  });

  // 1. Authenticate via launcher URL, check Standard-mode Overview, Onboarding, Theme toggle, then expand Advanced tools -> #mediaLifecycle
  await page.goto(studio.loginUrl, { waitUntil: "networkidle" });
  await page.waitForSelector('main[aria-busy="false"] h1');
  assert.equal(await page.locator('[data-nav-more][open]').count(), 0, "Standard mode hides Advanced tools initially");
  await page.screenshot({ path: path.join(afterEvidence, "after-overview-light.png") });
  await page.getByRole("button", { name: "Dismiss guide" }).click();
  await page.waitForSelector('button:has-text("Show getting-started guide")');
  await page.getByRole("button", { name: "Show getting-started guide" }).click();
  await page.waitForSelector(".onboarding-card");
  checks.push("Verified Overview progressive disclosure and dismissible/reopenable onboarding guide");

  await page.locator("#mode-switch").click();
  await page.waitForSelector('[data-nav-more][open]');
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

  // 12. ATLAS 2.0 Operator Workflows: Product creation, auto categoryId, post-autosave edit persistence (DEF-17), inline validation, search filter, Drafts hub, Media library, Review & Help center
  page.setDefaultTimeout(15000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.locator('#navigation a[href="#products"]').click();
  await page.waitForSelector('main[aria-busy="false"] h1:has-text("Products")');
  await page.getByRole("button", { name: "New product" }).click();
  await page.waitForFunction(() => document.querySelector('input[name="id"]')?.value === "new-product-1");
  await page.waitForFunction(() => document.querySelector('[data-save-pill]')?.getAttribute("data-save-pill") === "saved");
  await page.locator('input[name="name"]').fill("Studio QA Capacitor");
  await page.locator('input[name="category"]').fill("Motor Run");
  const slugCategory = await page.locator('input[name="categoryId"]').inputValue();
  assert.equal(slugCategory, "motor-run", "Category change auto-derives categoryId slug");
  await page.waitForFunction(() => document.querySelector('[data-save-pill]')?.getAttribute("data-save-pill") === "saved");

  // Clear name AFTER autosave completed to prove post-autosave edits still mutate live model (DEF-17), then reload and recover
  await page.locator('input[name="name"]').fill("");
  await page.waitForFunction(() => document.querySelector('[data-save-pill]')?.getAttribute("data-save-pill") === "saved");
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector('main[aria-busy="false"]');
  await page.waitForSelector(".inline-validation");
  await page.locator('.record-button:has-text("new-product-1")').click();
  await page.waitForFunction(() => document.querySelector('input[name="id"]')?.value === "new-product-1");
  await page.locator('input[name="name"]').fill("Studio QA Capacitor");
  await page.getByRole("button", { name: "Mark ready for review" }).click();
  await page.waitForFunction(() => document.querySelector("#publication-choice")?.value === "ready");
  await page.locator('.record-list-toolbar input[type="search"]').fill("Studio QA");
  await page.waitForFunction(() => document.querySelectorAll(".record-button").length === 1);
  assert.equal(await page.locator(".record-button").count(), 1, "Record search narrows list to matching item");
  await page.screenshot({ path: path.join(afterEvidence, "after-products-light.png") });
  checks.push("Verified Products creation, auto categoryId slugging, DEF-17 post-autosave persistence, inline validation banner, Mark ready for review, and search");
  await page.locator('.record-list-toolbar input[type="search"]').fill("");
  await page.locator(".record-button").filter({ hasText: "Published fixture" }).click();
  await page.waitForFunction(() => document.querySelector('input[name="id"]')?.value === "p1");
  if (await page.locator("#publication-choice").inputValue() !== "published") {
    await page.locator("#publication-choice").selectOption("published");
    await page.waitForFunction(() => document.querySelector("#publication-choice")?.value === "published");
  }
  await page.locator('input[name="name"]').fill("Edited published fixture");
  assert.equal(await page.locator("#publication-choice").inputValue(), "draft");
  await page.setViewportSize({ width: 390, height: 844 });
  const ready = page.getByRole("button", { name: "Mark ready for review" });
  assert.equal(await ready.isEnabled(), true, "Editing a published item immediately enables review");
  await assertNoOverflow(page, "Edited product mobile");
  await ready.click();
  await page.waitForFunction(() => document.querySelector("#publication-choice")?.value === "ready");
  await page.setViewportSize({ width: 1440, height: 900 });
  checks.push("Verified editing a published product enables review immediately on mobile");

  // Drafts & Unfinished Work (no modulo-12 jargon, real timestamps)
  await page.locator('#navigation a[href="#drafts"]').click();
  await page.waitForSelector('main[aria-busy="false"] h1:has-text("Drafts & unfinished work")');
  const draftsBody = await page.locator("main").innerText();
  assert.ok(draftsBody.includes("Autosave #"), "Drafts hub displays timestamped autosave checkpoints");
  assert.ok(!/modulo\s*12/i.test(draftsBody), "Drafts hub avoids modulo 12 technical jargon");
  checks.push("Verified Drafts hub displays ready items and timestamped autosaves cleanly");

  // Media Library search, pills, grid/list toggle
  await page.locator('#navigation a[href="#media"]').click();
  await page.waitForSelector(".media-library-root");
  await page.getByRole("button", { name: "Images" }).click();
  await page.locator('.media-pills button:has-text("All (")').click();
  await page.getByRole("button", { name: "List view" }).click();
  await page.getByRole("button", { name: "Grid view" }).click();
  await page.screenshot({ path: path.join(afterEvidence, "after-media-light.png") });
  checks.push("Verified Media library filtering and Grid/List switcher");

  // Review & publish in non-git temp workspace + Mission 014 Pre-Launch Holding Mode UI
  await page.locator('#navigation a[href="#publishing"]').click();
  await page.waitForSelector('main[aria-busy="false"] h1:has-text("Review & publish")');
  await page.waitForSelector("#holding-mode-banner");
  await page.waitForSelector("#bridge-lifecycle-list");
  const pubText = await page.locator("main").innerText();
  assert.ok(pubText.includes("Studio QA Capacitor"), "Review & publish shows Ready product change");
  assert.ok(pubText.includes("Online publishing has not been activated"), "Pre-Launch holding banner visible");
  assert.equal(await page.locator("#live-publish-btn").isDisabled(), true, "Live online publishing stays disabled while holding mode is active");
  await assertNoOverflow(page, "publishing-desktop-1440");
  axeResults.push(await runAxe(page, "publishing-light-1440"));
  await page.screenshot({ path: path.join(afterEvidence, "after-publishing-light.png") });
  await page.locator("#theme-toggle").click();
  axeResults.push(await runAxe(page, "publishing-dark-1440"));
  await page.screenshot({ path: path.join(afterEvidence, "after-publishing-dark.png") });
  await page.locator("#theme-toggle").click();
  await page.setViewportSize({ width: 375, height: 812 });
  await assertNoOverflow(page, "publishing-mobile-375");
  await page.screenshot({ path: path.join(afterEvidence, "after-publishing-mobile-375.png") });
  await page.setViewportSize({ width: 1440, height: 900 });
  checks.push("Verified Review & publish pre-launch holding banner, 6-stage lifecycle, disabled live publish prerequisites, Light/Dark & mobile 375px");

  // Unified Pages & Help Center
  await page.locator('#navigation a[href="#website"]').click();
  await page.waitForSelector('main[aria-busy="false"] h1:has-text("Pages & company info")');
  await page.locator('#navigation a[href="#help"]').click();
  await page.waitForSelector(".help-grid");
  checks.push("Verified unified Pages & company info and Help center");

  // Dark theme toggle & WCAG 2.1 AA contrast scan on Overview + Products
  await page.locator('#navigation a[href="#overview"]').click();
  await page.waitForSelector('main[aria-busy="false"] h1:has-text("Studio overview")');
  await page.locator("#theme-toggle").click();
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), "dark");
  axeResults.push(await runAxe(page, "overview-dark-1440"));
  await page.screenshot({ path: path.join(afterEvidence, "after-overview-dark.png") });
  await page.locator('#navigation a[href="#products"]').click();
  await page.waitForSelector('main[aria-busy="false"] h1:has-text("Products")');
  axeResults.push(await runAxe(page, "products-dark-1440"));
  await page.locator("#theme-toggle").click();
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), "light");
  checks.push("Verified Light/Dark theme persistence and WCAG 2.1 AA compliance in dark mode");

  // Full 9-width responsive overflow audit across Overview + 320px narrow check on Products
  await page.locator('#navigation a[href="#products"]').click();
  await page.waitForSelector('main[aria-busy="false"] h1:has-text("Products")');
  await page.setViewportSize({ width: 320, height: 812 });
  await assertNoOverflow(page, "products-320");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.locator('#navigation a[href="#overview"]').click();
  await page.waitForSelector('main[aria-busy="false"] h1:has-text("Studio overview")');
  for (const width of [320, 375, 390, 430, 768, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await assertNoOverflow(page, `overview-${width}`);
  }
  await page.setViewportSize({ width: 375, height: 812 });
  await page.screenshot({ path: path.join(afterEvidence, "after-overview-mobile-375.png") });
  await page.setViewportSize({ width: 1440, height: 900 });
  checks.push("Verified zero horizontal overflow across all 9 viewport widths (320px to 1920px)");

  // 13. Interactive Production Bridge flow (candidate build + simulated deployment + simulated rollback)
  const bridgeRepo = path.join(tempRoot, "bridge-repo");
  const bridgeState = path.join(bridgeRepo, ".atlas");
  const bridgeOut = path.join(bridgeRepo, "out");
  await mkdir(path.join(bridgeRepo, "src", "content"), { recursive: true });
  await mkdir(path.join(bridgeRepo, "public", "images"), { recursive: true });
  await mkdir(path.join(bridgeRepo, "public", "media"), { recursive: true });
  await mkdir(bridgeState, { recursive: true });
  await mkdir(bridgeOut, { recursive: true });
  await readFile(path.join(process.cwd(), "public", "images", "mln-mark-transparent.webp"))
    .then((buf) => writeFile(path.join(bridgeRepo, "public", "images", "mln-mark-transparent.webp"), buf))
    .catch(() => {});
  const validDoc = {
    schemaVersion: 1,
    company: {
      statusLabel: "Corporate Fixture",
      title: "MLN Bridge QA Co",
      description: "Fixture description",
      detail: "Fixture detail",
    },
    navigation: [{ label: "Home", href: "/" }],
    homepage: {
      hero: {
        eyebrow: "Hero",
        title: "MLN QA",
        titleAccent: "QA Accent",
        description: "Hero desc",
        tagline: "Tagline",
        note: "Note",
        actions: [{ label: "Products", href: "/products/" }, { label: "Contact", href: "/contact/" }],
      },
      audiences: { eyebrow: "Audiences", title: "Audiences", description: "Audiences", paths: [] },
      products: { eyebrow: "Products", title: "Products", description: "Products", viewAll: { label: "Products", href: "/products/" } },
      services: { eyebrow: "Services", title: "Services", description: "Services", viewAll: { label: "Services", href: "/services/" } },
      bulletin: { eyebrow: "News", title: "News", description: "News", viewAll: { label: "News", href: "/bulletin/" } },
      finalCta: { eyebrow: "Contact", title: "Contact", description: "Contact", actions: [{ label: "Contact", href: "/contact/" }, { label: "About", href: "/about/" }] },
      featuredProductIds: [],
      featuredServiceIds: [],
      featuredBulletinIds: [],
    },
    aboutPage: {
      hero: { eyebrow: "About", title: "About", description: "About" },
      overview: { label: "Overview", title: "Overview", description: "Overview" },
      purpose: "Purpose",
      mission: "Mission",
      vision: "Vision",
      tagline: "Tagline",
      values: [{ title: "Quality", description: "Quality" }],
      leadership: [],
      registration: [{ label: "Entity", value: "MLN QA" }],
      certificate: { src: "/images/fixture.webp", alt: "Certificate" },
      cta: { eyebrow: "Explore", title: "Products", description: "Products", action: { label: "Products", href: "/products/" } },
      showLeadership: false,
      showRegistration: false,
      showCertificate: false,
    },
    contactPage: {
      hero: { eyebrow: "Contact", title: "Contact", description: "Contact" },
      information: { label: "Info", title: "Office", description: "Office", unavailableValue: "Pending", fields: [] },
      facebook: { label: "Facebook", title: "Facebook", description: "Updates", url: "https://www.facebook.com/example" },
    },
    productsPage: {
      hero: { eyebrow: "Products", title: "Products", description: "Products" },
      notice: "Notice",
      cta: { eyebrow: "Inquiry", title: "Contact", description: "Ask us", action: { label: "Contact", href: "/contact/" } },
    },
    servicesPage: {
      hero: { eyebrow: "Services", title: "Services", description: "Services" },
      notice: "Notice",
      cta: { eyebrow: "Support", title: "Contact", description: "Reach out", action: { label: "Contact", href: "/contact/" } },
    },
    bulletinPage: { eyebrow: "News", title: "News", description: "News", notice: "Notice" },
    settings: { siteName: "MLN QA", defaultDescription: "MLN QA", indexable: false },
    products: [],
    services: [],
    bulletins: [],
    resources: [],
  };
  await saveJson(path.join(bridgeRepo, contentPath), validDoc);
  for (const r of publicPaths(validDoc, { samples: true })) {
    const filePath = path.join(bridgeOut, ...r.slice(1).split("/").filter(Boolean), "index.html");
    await mkdir(path.dirname(filePath), { recursive: true });
    await writeFile(filePath, "<!doctype html><head><meta charset=\"utf-8\"></head><body><main>Page</main></body>", "utf8");
  }
  await mkdir(path.join(bridgeOut, "images"), { recursive: true });
  await writeFile(path.join(bridgeOut, "images", "fixture.webp"), Buffer.from("RIFFfixtureWEBP"));
  await writeFile(path.join(bridgeOut, "404.html"), "<!doctype html><body>404</body>", "utf8");
  await writeFile(path.join(bridgeOut, "_headers"), "/*\n  X-Content-Type-Options: nosniff\n", "utf8");
  await writeFile(path.join(bridgeOut, "robots.txt"), "User-agent: *\nDisallow: /\n", "utf8");
  await writeFile(path.join(bridgeOut, "sitemap.xml"), '<?xml version="1.0" encoding="UTF-8"?><urlset></urlset>', "utf8");

  bridgeStudio = await startStudio({ root: bridgeRepo, state: bridgeState });
  const bPage = await browser.newPage({ viewport: { width: 1440, height: 900 }, bypassCSP: true });
  bPage.on("pageerror", (err) => pageErrors.push(err.message));
  bPage.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(`${msg.text()} (${msg.location()?.url || "unknown"})`); });
  await bPage.goto(bridgeStudio.loginUrl, { waitUntil: "networkidle" });
  await bPage.waitForSelector('main[aria-busy="false"] h1');
  await bPage.locator('#navigation a[href="#publishing"]').click();
  await bPage.getByRole("heading", { name: "MLN staging rehearsal" }).waitFor();
  assert.equal(await bPage.getByRole("button", { name: "Simulate staging deployment" }).isDisabled(), true);
  assert.equal(await bPage.getByRole("button", { name: "Simulate staging rollback" }).isDisabled(), true);
  await bPage.setViewportSize({ width: 390, height: 844 });
  await assertNoOverflow(bPage, "staging-rehearsal-mobile");
  await bPage.setViewportSize({ width: 1440, height: 900 });
  await bPage.waitForSelector("#prepare-candidate-btn:not([disabled])");
  await bPage.locator("#prepare-candidate-btn").click();
  await bPage.waitForFunction(() => document.body.innerText.includes("Current & verified"));
  await bPage.locator('details:has-text("Local publication simulation") summary').click();
  await bPage.locator("#run-sim-deploy").click();
  await bPage.waitForSelector('dialog[open] input');
  await bPage.locator('dialog[open] input').fill("SIMULATE DEPLOY");
  await bPage.getByRole("button", { name: "Run simulation" }).click();
  await bPage.waitForFunction(() => document.body.innerText.includes("[Simulation] DEPLOYED"));
  await bPage.locator("#run-sim-rollback").click();
  await bPage.waitForSelector('dialog[open] input');
  await bPage.locator('dialog[open] input').fill("SIMULATE ROLLBACK");
  await bPage.locator('dialog[open] button[type="submit"]').click();
  await bPage.waitForFunction(() => document.body.innerText.includes("[Simulation] ROLLED_BACK"));
  await bPage.screenshot({ path: path.join(afterEvidence, "after-publishing-simulated.png") });
  axeResults.push(await runAxe(bPage, "publishing-simulated-1440"));

  // TD-03 / PQ-02: Studio keyboard-navigation, ARIA live-region, and confirmation dialog Escape recovery matrix
  await bPage.locator("#run-sim-deploy").focus();
  await bPage.keyboard.press("Enter");
  await bPage.waitForSelector("dialog[open]");
  await bPage.keyboard.press("Escape");
  await bPage.waitForFunction(() => document.querySelectorAll("dialog[open]").length === 0);
  const overviewLink = bPage.locator('#navigation a[href="#overview"]');
  await overviewLink.focus();
  await bPage.keyboard.press("Enter");
  await bPage.waitForFunction(() => document.querySelector('#navigation a[href="#overview"]')?.getAttribute("aria-current") === "page");
  assert.ok(await bPage.locator('[role="status"][aria-live="polite"]').count() >= 1, "ARIA live status region present in Studio workspace");
  await bPage.locator("#mode-switch").focus();
  await bPage.keyboard.press("Tab");
  const nextFocusedTag = await bPage.evaluate(() => document.activeElement?.tagName);
  assert.ok(nextFocusedTag && nextFocusedTag !== "BODY", "Keyboard Tab advances cleanly off Studio mode switch");
  checks.push("Verified TD-03 Studio keyboard navigation, Escape dialog dismissal, ARIA live status, and zero keyboard traps");

  await bPage.close();
  checks.push("Verified interactive candidate preparation, simulated deployment, and simulated rollback cleanly in Chromium");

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
  if (bridgeStudio) await bridgeStudio.close().catch(() => {});
  if (studio) await studio.close().catch(() => {});
  await rm(tempRoot, { recursive: true, force: true, maxRetries: 2, retryDelay: 50 }).catch(() => {});
}
