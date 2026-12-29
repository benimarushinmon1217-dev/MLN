import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright-core";

const origin = process.env.MLN_QA_ORIGIN ?? "http://127.0.0.1:4173";
assert.ok(/^http:\/\/127\.0\.0\.1:\d+$/.test(origin), "Use a loopback static preview for verification.");
const fixture = process.env.MLN_QA_FIXTURE === "1";
const evidence = process.env.MLN_QA_EVIDENCE;
if (evidence) mkdirSync(evidence, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, headless: true });
const routes = ["/", "/about/", "/products/", "/products/electric-current-correctors/", "/products/cardiovolt-food-supplement/",
  "/products/compare/", "/products/finder/", "/products/shortlist/", "/search/", "/resources/", "/services/", "/bulletin/",
  "/bulletin/mln-announces-voltshield-product-line/", "/bulletin/sec-certificate-received/", "/bulletin/corporate-office-established/",
  "/contact/", "/calculator/"];
const viewports = [320, 375, 390, 430, 768, 1024, 1280, 1440, 1920];
const overflows = [];
const axeResults = [];
const interactionChecks = [];
const issues = [];
const axeSource = readFileSync(join(process.cwd(), "node_modules", "axe-core", "axe.min.js"), "utf8");

function record(name, action) {
  return Promise.resolve().then(action).then(() => interactionChecks.push(name)).catch((error) => {
    issues.push({ check: name, message: error.message });
  });
}

async function open(page, path) {
  const response = await page.goto(origin + path, { waitUntil: "load" });
  assert.equal(response?.status(), 200, path);
  await page.locator("main h1").first().waitFor({ state: "visible" });
  if (await page.evaluate(() => document.fonts.status === "loading")) await page.evaluate(() => document.fonts.ready);
  return response;
}

async function checkText(locator, expected) {
  await locator.filter({ hasText: expected }).first().waitFor({ state: "visible" });
}

try {
  if (!fixture) {
    for (const colorScheme of ["light", "dark"]) {
      const context = await browser.newContext({ colorScheme, reducedMotion: "reduce" });
      const pages = await Promise.all(Array.from({ length: 3 }, () => context.newPage()));
      const jobs = viewports.flatMap((width) => routes.map((path) => ({ width, path })));
      await Promise.all(pages.map(async (page, index) => {
        for (const { width, path } of jobs.filter((_, at) => at % pages.length === index)) {
          await page.setViewportSize({ width, height: width < 768 ? 844 : 900 });
          await open(page, path);
          await page.waitForFunction((theme) => document.documentElement.dataset.theme === theme, colorScheme);
          const dimensions = await page.evaluate(() => {
            const headerEnd = document.querySelector(".site-header__actions")?.getBoundingClientRect().right ?? 0;
            return { width: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth, headerEnd };
          });
          if (dimensions.scroll > dimensions.width + 1 || dimensions.headerEnd > dimensions.width + 1) overflows.push({ path, width, colorScheme, ...dimensions });
          if (evidence && ((width === 390 && ["/", "/products/compare/", "/search/", "/resources/", "/calculator/", "/services/", "/bulletin/"].includes(path)) ||
            (width === 1440 && ["/", "/products/electric-current-correctors/", "/products/finder/", "/services/", "/bulletin/"].includes(path)))) {
            await page.waitForFunction(() => [...document.images].filter((image) => {
              const rect = image.getBoundingClientRect();
              return rect.top < innerHeight && rect.bottom > 0;
            }).every((image) => image.complete && image.naturalWidth > 0), null, { timeout: 10000 });
            await page.screenshot({ path: join(evidence, `${path === "/" ? "home" : path.split("/").filter(Boolean).join("-")}-${width}-${colorScheme}.png`), animations: "disabled" });
          }
        }
      }));
      await context.close();
    }
  }

  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce", colorScheme: "light" });
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin });
  const page = await context.newPage();
  page.setDefaultTimeout(6500);
  const id = "product-voltshield";
  const lamp = `${id}~60-uf`;
  const params = (values) => new URLSearchParams({ items: values.join(",") });

  if (fixture) {
    await record("approved resources, filters, real download and printable shared facts", async () => {
      await open(page, "/search/");
      await page.getByRole("searchbox", { name: "Search the showroom" }).fill("QA file");
      await page.locator('.silva-list a[href="/resources/qa-public-file/"]').waitFor();
      await open(page, "/resources/");
      await page.getByRole("searchbox", { name: "Search resources" }).fill("QA file");
      await checkText(page.getByRole("status"), "1 resource");
      const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Download QA file" }).click()]);
      assert.equal(download.suggestedFilename(), "silva-test-file.pdf");
      assert.equal(await download.failure(), null);
      await page.locator('a[href="/resources/qa-public-file/"]').click();
      await page.getByRole("link", { name: /Preview PDF/ }).waitFor();
      await checkText(page.getByRole("main"), "v1");
      await open(page, "/resources/qa-technical-print/");
      await checkText(page.getByRole("main"), "60 µF");
      await page.getByRole("button", { name: "Print or Save as PDF" }).waitFor();
      const pdf = await page.pdf({ format: "A4" });
      assert.equal(pdf.subarray(0, 5).toString(), "%PDF-");
    });
    await record("published bulletin, references, filters, social cards and Atom", async () => {
      await open(page, "/bulletin/");
      await page.getByRole("searchbox", { name: "Search announcements" }).fill("QA bulletin");
      await page.locator(".bulletin-results").filter({ hasText: /Showing 1 of \d+/ }).waitFor();
      await page.getByRole("link", { name: /Read QA bulletin/ }).click();
      await page.getByRole("heading", { name: "QA bulletin" }).waitFor();
      await page.getByRole("link", { name: "QA file" }).waitFor();
      await page.getByRole("button", { name: "Copy link" }).waitFor();
      const feed = await (await page.request.get(`${origin}/feed.xml`)).text();
      const parsed = await page.evaluate((xml) => {
        const doc = new DOMParser().parseFromString(xml, "application/xml");
        return { error: !!doc.querySelector("parsererror"), items: [...doc.querySelectorAll("entry id")].map((item) => item.textContent) };
      }, feed);
      assert.equal(parsed.error, false);
      assert.ok(parsed.items.some((item) => item.endsWith("/bulletin/qa-bulletin/")));
      for (const path of ["/social/bulletin--qa-bulletin.png", "/social/resources--qa-public-file.png"]) {
        const response = await page.request.get(origin + path);
        assert.equal(response.status(), 200);
        assert.equal((await response.body()).subarray(1, 4).toString(), "PNG");
      }
      for (const path of ["/bulletin/qa-draft/", "/downloads/silva-test-private.pdf"]) {
        assert.equal((await page.request.get(origin + path)).status(), 404, path);
      }
    });
    await record("verified contact links and approved finder rules", async () => {
      await open(page, `/contact/?${params([lamp])}`);
      const email = await page.getByRole("link", { name: /Test email/ }).getAttribute("href");
      assert.match(new URL(email).searchParams.get("subject"), /60 µF/);
      await open(page, "/products/finder/?guide=qa-rule");
      await checkText(page.getByRole("status"), "1 match");
      await checkText(page.getByRole("main"), "QA deterministic criteria");
    });
  } else {
    await record("theme switch persists and the homepage uses the responsive product asset", async () => {
      await open(page, "/");
      await page.waitForFunction(() => {
        const current = document.querySelector(".reference-carton__product")?.currentSrc ?? "";
        return current.includes("voltshield-package-window-unit");
      });
      const theme = page.getByRole("button", { name: "Toggle color theme" });
      await theme.click();
      await page.waitForFunction(() => document.documentElement.dataset.theme === "dark");
      await open(page, "/products/");
      await page.waitForFunction(() => document.documentElement.dataset.theme === "dark");
      await theme.click();
      await page.waitForFunction(() => document.documentElement.dataset.theme === "light");
      await page.evaluate(() => localStorage.removeItem("mln-theme"));
    });
    await record("homepage product view and zoom controls work without overlap at custom widths", async () => {
      await open(page, "/");
      const viewer = page.getByRole("group", { name: /Interactive VoltShield package model/ });
      const viewControls = page.getByRole("group", { name: "Product view presets" });
      const zoomControls = page.getByRole("group", { name: "Product zoom" });
      for (const width of [...viewports, 540, 1100]) {
        await page.setViewportSize({ width, height: width < 768 ? 844 : 900 });
        const [views, zoom] = await Promise.all([viewControls.boundingBox(), zoomControls.boundingBox()]);
        assert.ok(views && zoom, `view controls remain visible at ${width}px`);
        assert.ok(views.x >= 0 && views.x + views.width <= width + 1, `view controls stay within ${width}px viewport`);
        assert.ok(zoom.x >= 0 && zoom.x + zoom.width <= width + 1, `zoom controls stay within ${width}px viewport`);
        assert.ok(!(views.x < zoom.x + zoom.width && zoom.x < views.x + views.width && views.y < zoom.y + zoom.height && zoom.y < views.y + views.height), `view and zoom controls do not overlap at ${width}px`);
      }
      await page.setViewportSize({ width: 390, height: 844 });

      const object = page.locator(".hero-product-stage__object");
      for (const [name, transform] of [["Front view", "rotateX(0deg) rotateY(0deg)"], ["Back view", "rotateX(0deg) rotateY(180deg)"], ["Angled view", "rotateX(5.5deg) rotateY(-29.2deg)"]]) {
        await page.getByRole("button", { name }).click();
        assert.equal(await object.getAttribute("style"), `transform: ${transform};`);
        assert.equal(await page.getByRole("button", { name }).getAttribute("aria-pressed"), "true");
      }

      const zoomIn = page.getByRole("button", { name: "Zoom in" });
      const zoomOut = page.getByRole("button", { name: "Zoom out" });
      const resetZoom = page.getByRole("button", { name: "Reset product zoom" });
      await zoomIn.click();
      assert.equal(await resetZoom.innerText(), "125%");
      await zoomOut.click();
      assert.equal(await resetZoom.innerText(), "100%");
      for (let step = 0; step < 6; step++) await zoomIn.click();
      assert.equal(await resetZoom.innerText(), "250%");
      assert.equal(await zoomIn.isDisabled(), true);
      for (let step = 0; step < 7; step++) await zoomOut.click();
      assert.equal(await resetZoom.innerText(), "80%");
      assert.equal(await zoomOut.isDisabled(), true);
      await resetZoom.click();
      assert.equal(await resetZoom.innerText(), "100%");

      const initialTransform = await object.getAttribute("style");
      await viewer.focus();
      await page.keyboard.press("ArrowRight");
      assert.notEqual(await object.getAttribute("style"), initialTransform, "arrow keys rotate the focused viewer");
      await page.keyboard.press("Home");
      assert.equal(await object.getAttribute("style"), initialTransform, "Home restores the initial view");
      assert.equal(await resetZoom.innerText(), "100%", "Home also resets zoom");
      const bounds = await viewer.boundingBox();
      assert.ok(bounds);
      await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
      await page.mouse.down();
      await page.mouse.move(bounds.x + bounds.width / 2 + 36, bounds.y + bounds.height / 2 + 12, { steps: 4 });
      await page.mouse.up();
      await page.waitForFunction((style) => document.querySelector(".hero-product-stage__object")?.getAttribute("style") !== style, initialTransform);
    });
    await record("search keyboard, ranking and empty state", async () => {
      await open(page, "/search/");
      const input = page.getByRole("searchbox", { name: "Search the showroom" });
      await input.fill("60μF");
      await input.press("Enter");
      const first = page.getByRole("main").locator(".silva-list h2 a").first();
      assert.equal(await first.getAttribute("href"), "/products/electric-current-correctors/#variant-60-uf");
      assert.match(new URL(page.url()).search, /q=/);
      await page.getByLabel("Result type").selectOption("Service");
      await checkText(page.getByRole("status"), "No results");
    });
    await record("touch navigation opens and Escape restores focus", async () => {
      await open(page, "/products/");
      const menu = page.locator("summary[aria-controls='mobile-primary-navigation']");
      await menu.click();
      await page.getByRole("navigation", { name: "Mobile primary navigation" }).waitFor();
      await page.keyboard.press("Escape");
      assert.equal(await menu.evaluate((target) => target.parentElement.open), false);
      assert.equal(await menu.evaluate((target) => document.activeElement === target), true);
    });
    await record("finder filters and malformed inputs", async () => {
      await open(page, "/products/finder/?capacitance=broken");
      await checkText(page.getByRole("status"), "Unavailable filters");
      await page.getByLabel("Documented capacitance").selectOption("60");
      await checkText(page.getByRole("status"), "1 match");
      await page.getByLabel("Category", { exact: true }).selectOption("food-supplement");
      await checkText(page.getByRole("status"), "No products match");
      await page.getByRole("button", { name: "Reset filters" }).click();
      await checkText(page.getByRole("status"), "2 matches");
    });
    await record("homepage calculator entry, appliance estimate, bill mode and capacitance guidance", async () => {
      await open(page, "/");
      await page.locator('a[href="/calculator/"]').first().click();
      await page.waitForURL(`${origin}/calculator/`);
      await page.getByLabel("Hours per day").fill("5");
      await page.getByRole("button", { name: "Calculate usage" }).click();
      await checkText(page.locator(".load-result"), "2.25 kWh");
      await page.getByLabel("Add an appliance").selectOption({ label: "LED TV" });
      await page.getByRole("button", { name: "Add appliance" }).click();
      await page.getByLabel("Hours per day").nth(1).fill("2");
      await page.getByRole("button", { name: "Calculate usage" }).click();
      await checkText(page.locator(".load-result"), "8.25 kWh");
      await page.getByRole("button", { name: "Remove LED TV" }).click();
      await page.getByRole("radio", { name: "Monthly bill" }).check();
      await page.getByLabel("Monthly consumption (kWh)").fill("123.45");
      await page.getByRole("button", { name: "Calculate usage" }).click();
      await checkText(page.locator(".load-result"), "123.45 kWh");
      const capacitance = page.getByLabel("Electrician-specified capacitance (µF)");
      await capacitance.fill("60");
      const match = page.locator(".load-selection a[href*='variant-60-uf']");
      await match.waitFor({ state: "visible" });
      await capacitance.fill("999");
      await checkText(page.locator(".load-selection"), "No exact documented match");
      await checkText(page.locator(".load-selection"), "No energy savings are guaranteed");
      assert.equal(await page.getByRole("link", { name: "Contact MLN" }).getAttribute("href"), "/contact/");
      assert.equal(await page.getByRole("link", { name: "Compare products" }).getAttribute("href"), "/products/compare/");
      if (evidence) await page.screenshot({ path: join(evidence, "calculator-390-light.png"), animations: "disabled" });
    });
    await record("comparison selection, mobile missing data and copied URL", async () => {
      await open(page, "/products/compare/");
      await page.getByRole("checkbox", { name: /60 µF/ }).uncheck();
      await checkText(page.locator(".silva-compare-mobile").first(), "Awaiting MLN confirmation");
      await page.getByRole("button", { name: "Copy link" }).click();
      await checkText(page.getByRole("status"), "Copied.");
      const copy = await page.evaluate(() => navigator.clipboard.readText());
      assert.match(copy, /products\/compare\/\?items=/);
      assert.ok(!new URL(copy).searchParams.get("items").includes("60-uf"));
      await open(page, `/products/compare/?${params([lamp, "obsolete"])}`);
      await checkText(page.getByRole("status"), "Some selections are unavailable");
    });
    await record("browser-local shortlist add, persist, remove, clear and shared selection", async () => {
      await open(page, "/products/electric-current-correctors/");
      await page.getByRole("button", { name: /^Save to shortlist:/ }).first().click();
      await page.getByRole("button", { name: /Save to shortlist:.*60 µF/ }).click();
      await open(page, "/products/shortlist/");
      await checkText(page.getByRole("status"), "2 items");
      await page.reload();
      await checkText(page.getByRole("status"), "2 items");
      await page.getByRole("button", { name: /Remove.*60 µF/ }).click();
      await checkText(page.getByRole("status"), "1 item");
      await page.getByRole("button", { name: "Clear shortlist" }).click();
      await checkText(page.getByRole("status"), "Your shortlist is empty");
      await open(page, `/products/shortlist/?${params([lamp, "obsolete"])}`);
      await checkText(page.getByRole("status"), "Some items from this link are unavailable");
      await checkText(page.getByRole("main"), "60 µF");
      assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem("mln-shortlist-v1"))), []);
      await page.evaluate(() => localStorage.setItem("mln-shortlist-v1", '[malformed'));
      await open(page, "/products/shortlist/");
      await checkText(page.getByRole("status"), "Your shortlist is empty");
    });
    await record("gallery keyboard, zoom, Escape and focus restoration", async () => {
      await open(page, "/products/electric-current-correctors/");
      const trigger = page.getByRole("button", { name: "Explore images" });
      await trigger.focus();
      await page.keyboard.press("Enter");
      const dialog = page.getByRole("dialog");
      await dialog.waitFor();
      await page.keyboard.press("ArrowRight");
      await checkText(dialog, /Image 2 of \d+/);
      await dialog.getByRole("button", { name: "Zoom in" }).click();
      assert.equal(await dialog.getByRole("button", { name: "Fit image" }).getAttribute("aria-pressed"), "true");
      if (evidence) await page.screenshot({ path: join(evidence, "gallery-390-light.png") });
      await page.keyboard.press("Escape");
      await dialog.waitFor({ state: "hidden" });
      assert.equal(await trigger.evaluate((target) => document.activeElement === target), true);
    });
    await record("contact references, copy and unauthorized channels excluded", async () => {
      await open(page, `/contact/?${params([lamp])}`);
      await checkText(page.getByRole("main"), "60 µF");
      await page.getByRole("button", { name: "Copy product summary" }).click();
      await checkText(page.getByRole("status"), "Copied.");
      assert.match(await page.evaluate(() => navigator.clipboard.readText()), /variant-60-uf/);
      assert.ok(await page.locator("main a[href^='https://www.facebook.com/']").count(), "the approved Facebook contact channel remains available");
      assert.equal(await page.locator("main a[href^='mailto:'], main a[href^='tel:']").count(), 0, "unconfirmed direct email and phone channels remain absent");
    });
    await record("share API payload and manual clipboard fallback", async () => {
      await context.addInitScript(() => {
        Object.defineProperty(navigator, "share", { configurable: true, value: async (value) => { window.silvaShare = value; } });
        Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async () => { throw new Error("Test clipboard denied"); } } });
      });
      await open(page, "/products/cardiovolt-food-supplement/?utm_source=fixture");
      await page.getByRole("button", { name: "Share", exact: true }).click();
      assert.equal(await page.evaluate(() => window.silvaShare.url), `${origin}/products/cardiovolt-food-supplement/`);
      await page.getByRole("button", { name: "Copy link" }).click();
      const manual = page.getByRole("textbox", { name: "Text to copy" });
      assert.equal(await manual.inputValue(), `${origin}/products/cardiovolt-food-supplement/`);
    });
    await record("gallery touch swipe changes the image", async () => {
      const touch = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
      try {
        const touchPage = await touch.newPage();
        await open(touchPage, "/products/electric-current-correctors/");
        await touchPage.getByRole("button", { name: "Explore images" }).tap();
        await touchPage.locator(".silva-gallery-stage").evaluate((target) => {
          for (const [type, x] of [["touchstart", 250], ["touchend", 100]]) {
            target.dispatchEvent(new TouchEvent(type, { bubbles: true, changedTouches: [new Touch({ identifier: 1, target, clientX: x, clientY: 270 })] }));
          }
        });
        await checkText(touchPage.getByRole("dialog"), /Image 2 of \d+/);
      } finally { await touch.close(); }
    });
    for (const reducedMotion of ["reduce", "no-preference"]) await record(`logo rewind with ${reducedMotion}`, async () => {
      await page.emulateMedia({ reducedMotion });
      await open(page, "/");
      await page.evaluate(() => { window.silvaPageMarker = "same document"; window.scrollTo({ top: 1500, behavior: "instant" }); });
      await page.waitForFunction(() => window.scrollY >= 1000);
      await page.locator(".site-brand").click();
      await page.waitForFunction(() => window.scrollY <= 1);
      assert.equal(await page.evaluate(() => window.silvaPageMarker), "same document");
      await open(page, "/about/");
      await page.locator(".site-brand").click();
      await page.waitForURL(`${origin}/`);
    });
    await record("static files, missing routes and UTM destination", async () => {
      const response = await open(page, "/products/electric-current-correctors/?utm_source=print&utm_medium=qr&utm_campaign=showroom");
      assert.match(await response.text(), /VoltShield/);
      assert.ok(!((await page.locator("link[rel='canonical']").getAttribute("href", { timeout: 500 }).catch(() => "")) ?? "").includes("utm_"));
      const index = await (await page.request.get(`${origin}/search-index.json`)).json();
      assert.equal(index.entries.filter(({ kind }) => kind === "Variant").length, 3);
      assert.ok(index.entries.some(({ kind }) => kind === "Announcement"), "published bulletins remain searchable");
      assert.equal(index.entries.some(({ kind }) => kind === "Resource"), false, "no unapproved resource is indexed");
      assert.equal((await page.request.get(origin + "/bulletin/mln-announces-voltshield-product-line/")).status(), 200, "published VoltShield bulletin remains available");
      assert.equal((await page.request.get(origin + "/images/sec-certificate.jpg")).status(), 200, "approved certificate artwork remains available");
      for (const path of ["/missing/", "/resources/_unpublished/", "/admin/"]) {
        assert.equal((await page.request.get(origin + path)).status(), 404, path);
      }
      const card = await page.request.get(`${origin}/social/products--electric-current-correctors.png`);
      assert.equal(card.status(), 200);
      assert.equal((await card.body()).subarray(1, 4).toString(), "PNG");
    });
    await record("bulletin leadership and announcement sections stay connected", async () => {
      for (const [width, maxHeroGap] of [[390, 80], [1440, 120]]) {
        await page.setViewportSize({ width, height: width < 768 ? 844 : 900 });
        await open(page, "/bulletin/");
        await page.locator(".silva-filters").waitFor();
        const gaps = await page.evaluate(() => {
          const bounds = (selector) => document.querySelector(selector).getBoundingClientRect();
          return {
            heroToLeadership: bounds(".leadership-messages h2").top - bounds(".page-hero").bottom,
            leadershipToFeed: bounds(".silva-filters").top - bounds(".leadership-messages").bottom,
          };
        });
        assert.ok(gaps.heroToLeadership >= 0 && gaps.heroToLeadership <= maxHeroGap,
          `Bulletin leadership begins within ${maxHeroGap}px of the hero at ${width}px: ${gaps.heroToLeadership}px`);
        assert.ok(gaps.leadershipToFeed >= 0 && gaps.leadershipToFeed <= 48,
          `Bulletin controls follow leadership with at most 48px of space at ${width}px: ${gaps.leadershipToFeed}px`);
      }
    });
    await record("services page avoids repeated summary copy and retains service details", async () => {
      for (const [width, height] of [[390, 844], [1440, 900]]) {
        await page.setViewportSize({ width, height });
        await open(page, "/services/");
        const heroSummary = (await page.locator(".page-hero__description").innerText()).trim();
        const offerings = page.locator(".services-section-heading").last();
        assert.equal(await offerings.locator("h2").innerText(), "Explore Service Options");
        assert.notEqual((await offerings.locator(".section-heading__description").innerText()).trim(), heroSummary);
        assert.ok(await page.locator(".services-offering-row").count() > 0, "approved service details remain visible");
        assert.ok(await page.locator(".services-page-cta a").count() > 0, "the contact action remains available");
      }
    });
    await record("essential pages remain readable without JavaScript", async () => {
      const withoutJs = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 320, height: 844 } });
      try {
        const noJsPage = await withoutJs.newPage();
        for (const [path, copy] of [["/products/", "Product Finder"], ["/products/electric-current-correctors/", "120 µF"],
          ["/products/compare/", "Awaiting MLN confirmation"], ["/products/finder/", "VoltShield"], ["/resources/", "resources are pending"],
          ["/search/", "Browse site sections"], ["/contact/", "Corporate office"],
          ["/bulletin/mln-announces-voltshield-product-line/", "Modern Life Network Incorporated Announces VoltShield Product Line"],
          ["/bulletin/sec-certificate-received/", "SEC Certificate of Incorporation Received"],
          ["/bulletin/corporate-office-established/", "Corporate Office Established in Lipa City, Batangas"]]) {
          await open(noJsPage, path);
          const html = await noJsPage.locator("main").innerHTML();
          assert.ok(html.toLowerCase().includes(copy.toLowerCase()), `${path} missing ${copy}`);
        }
      } finally { await withoutJs.close(); }
    });

    for (const theme of ["light", "dark"]) {
      await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
      for (const path of routes) {
        await open(page, path);
        await page.waitForFunction((value) => document.documentElement.dataset.theme === value, theme);
        await page.evaluate(axeSource);
        const violations = await page.evaluate(async () => (await window.axe.run(document.querySelector("main"), {
          runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] },
        })).violations.map(({ id, impact, nodes }) => ({ id, impact, nodes: nodes.map(({ target }) => target) })));
        axeResults.push({ theme, path, violations });
      }
    }
  }
  await context.close();
} finally {
  await browser.close();
}

const result = { responsiveChecks: fixture ? 0 : viewports.length * routes.length * 2, overflows, interactionChecks, issues, axeResults };
if (evidence) writeFileSync(join(evidence, fixture ? "fixture-browser.json" : "browser-report.json"), JSON.stringify(result, null, 2));
console.log(JSON.stringify({ ...result, axeResults: axeResults.filter(({ violations }) => violations.length) }, null, 2));
if (overflows.length || issues.length || axeResults.some(({ violations }) => violations.length)) process.exitCode = 1;
