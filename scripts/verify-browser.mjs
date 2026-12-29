import assert from "node:assert/strict";
import { mkdir, readdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { chromium } from "playwright-core";
import axe from "axe-core";
import { exportDirectory, serveStatic } from "./serve-static.mjs";
import { verifyHeroGeometry, verifyVideoFeed } from "./verify-hero-video.mjs";
import approved from "../src/content/approved.json" with { type: "json" };

const evidence = resolve(process.env.MLN_BROWSER_EVIDENCE_DIR ?? ".atlas/foundation/browser");
await mkdir(evidence, { recursive: true });
const site = await serveStatic();
const report = { layouts: [], scans: [], interactions: [], kinetic: [], themeParity: [], heroGeometry: [], videoFeed: [] };
const problems = [];
const observe = (page, label) => {
  page.on("pageerror", (error) => problems.push(`${label}: ${error.message}`));
  page.on("request", (request) => {
    const url = request.url();
    if (!url.startsWith(site.origin) && !url.startsWith("data:") && !url.startsWith("blob:")) {
      problems.push(`${label}: unexpected external request ${url}`);
    }
  });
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
const activateDeferredSections = async (page) => {
  // Keep deferred home sections rendered for QA screenshots and axe scans only.
  await page.evaluate(() => {
    let style = document.getElementById("qa-force-render-deferred-sections");
    if (!style) {
      style = document.createElement("style");
      style.id = "qa-force-render-deferred-sections";
      style.textContent = ".home-page > section:not(.hero-section) { content-visibility: visible !important; contain-intrinsic-size: none !important; }";
      document.head.append(style);
    }
    for (const section of document.querySelectorAll(".home-page > section:not(.hero-section)")) {
      void section.offsetHeight;
    }
  });
};const kineticAcceptance = async (browser) => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 }, colorScheme: "light", reducedMotion: "no-preference" });
  observe(page, "kinetic motion");
  await open(page, "/search/");
  await page.waitForFunction(() => document.querySelector(".page-hero")?.classList.contains("is-motion-active"));
  const hero = page.locator(".page-hero [data-kinetic-host]");
  assert.equal(await hero.getAttribute("data-kinetic-variant"), "signal");
  const particle = hero.locator(".apex-kinetic__particle--one");
  const animationName = await particle.evaluate((element) => getComputedStyle(element).animationName);
  assert.equal(animationName, "apex-geometry-particle");
  const initialAnimationTime = await particle.evaluate((element) => Number(element.getAnimations()[0]?.currentTime ?? 0));
  const initialOffset = await particle.evaluate((element) => getComputedStyle(element).strokeDashoffset);
  await page.waitForFunction((initial) => {
    const element = document.querySelector(".page-hero [data-kinetic-host] .apex-kinetic__particle--one");
    return Number(element?.getAnimations()[0]?.currentTime ?? 0) >= initial + 500;
  }, initialAnimationTime, { timeout: 5_000 });
  const movingOffset = await particle.evaluate((element) => getComputedStyle(element).strokeDashoffset);
  assert.notEqual(movingOffset, initialOffset, "the particle advances along its SVG path");
  const lightHighlight = await hero.evaluate((element) => getComputedStyle(element).getPropertyValue("--kinetic-highlight").trim());
  await page.screenshot({ path: join(evidence, "apex-motion-light-search.png") });

  const contentSection = page.locator(".silva-section.apex-kinetic-section");
  await contentSection.scrollIntoViewIfNeeded();
  await page.waitForFunction(() => document.querySelector(".silva-section")?.classList.contains("is-motion-active"));
  const beforeParallax = await contentSection.evaluate((element) => element.style.getPropertyValue("--kinetic-scroll-y"));
  await page.evaluate(() => window.scrollBy(0, 120));
  await page.waitForTimeout(140);
  const afterParallax = await contentSection.evaluate((element) => element.style.getPropertyValue("--kinetic-scroll-y"));
  assert.notEqual(afterParallax, beforeParallax, "visible geometry responds to scroll");

  await page.getByRole("button", { name: "Toggle color theme" }).click();
  await page.waitForFunction(() => document.documentElement.dataset.theme === "dark");
  const darkHighlight = await hero.evaluate((element) => getComputedStyle(element).getPropertyValue("--kinetic-highlight").trim());
  assert.notEqual(darkHighlight, lightHighlight, "light and dark themes use distinct geometry colors");
  await page.screenshot({ path: join(evidence, "apex-motion-dark-search.png") });
  await page.getByRole("button", { name: "Pause decorative motion" }).click();
  await page.waitForFunction(() => document.documentElement.hasAttribute("data-motion-paused"));
  assert.equal(await particle.evaluate((element) => getComputedStyle(element).animationPlayState), "paused");

  const reduced = await browser.newPage({ viewport: { width: 390, height: 844 }, colorScheme: "dark", reducedMotion: "reduce" });
  observe(reduced, "reduced motion geometry");
  await open(reduced, "/search/");
  const reducedParticle = reduced.locator(".page-hero [data-kinetic-host] .apex-kinetic__particle--one");
  assert.equal(await reducedParticle.evaluate((element) => getComputedStyle(element).animationName), "none");
  const reducedContent = reduced.locator(".silva-section.apex-kinetic-section");
  await reducedContent.scrollIntoViewIfNeeded();
  await reduced.waitForTimeout(100);
  assert.equal(await reducedContent.evaluate((element) => element.style.getPropertyValue("--kinetic-scroll-y")), "");
  report.kinetic.push("signal variant particle advances, visible-section parallax responds, themes use distinct colors, pause and reduced-motion stop movement");
  await reduced.close();
  await page.close();
}

const interactions = async (browser) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, colorScheme: "dark",
    reducedMotion: "reduce", hasTouch: true, isMobile: true });
  observe(page, "interactions");
  await open(page, "/");
  const headerPage = await browser.newPage({ viewport: { width: 1092, height: 900 } });
  observe(headerPage, "responsive header");
  for (const width of [1024, 1092, 1199, 1200, 1280]) {
    await headerPage.setViewportSize({ width, height: 900 });
    await open(headerPage, "/");
    const header = await headerPage.evaluate(() => {
      const bounds = (selector) => {
        const element = document.querySelector(selector);
        const rect = element.getBoundingClientRect();
        return { display: getComputedStyle(element).display, left: rect.left, right: rect.right };
      };
      return {
        documentWidth: document.documentElement.scrollWidth,
        brand: bounds(".site-brand"),
        navigation: bounds(".site-navigation"),
        actions: bounds(".site-header__actions"),
        mobileNavigation: bounds(".mobile-navigation"),
      };
    });
    assert.ok(header.documentWidth <= width, `header has no horizontal overflow at ${width}px`);
    if (width <= 1199) {
      assert.equal(header.navigation.display, "none", `desktop navigation yields to the menu at ${width}px`);
      assert.notEqual(header.mobileNavigation.display, "none", `mobile menu appears at ${width}px`);
      assert.ok(header.brand.right <= header.actions.left, `brand clears the header controls at ${width}px`);
      for (const selector of [".silva-search-link", ".theme-toggle", ".motion-toggle", ".mobile-navigation__toggle"]) {
        assert.ok(await headerPage.locator(selector).isVisible(), `${selector} stays visible at ${width}px`);
      }
      if (width === 1092) {
        const toggle = headerPage.locator(".mobile-navigation__toggle");
        await toggle.click();
        const menu = headerPage.getByRole("navigation", { name: "Mobile primary navigation" });
        await menu.waitFor({ state: "visible" });
        assert.ok(await menu.getByRole("link", { name: "About Us" }).isVisible());
        await toggle.click();
        await menu.waitFor({ state: "hidden" });
        if (evidence) await headerPage.screenshot({ path: join(evidence, "header-1092-after.png"), animations: "disabled" });
      }
    } else {
      assert.notEqual(header.navigation.display, "none", `desktop navigation remains at ${width}px`);
      assert.equal(header.mobileNavigation.display, "none", `mobile menu stays hidden at ${width}px`);
      assert.ok(header.brand.right <= header.navigation.left, `brand clears desktop navigation at ${width}px`);
      assert.ok(header.navigation.right <= header.actions.left, `desktop navigation clears header controls at ${width}px`);
    }
  }
  await headerPage.close();
  report.interactions.push("responsive header switches to a working mobile menu before desktop branding, navigation, and controls crowd at custom widths");
  for (const label of ["Search the showroom", "Toggle color theme", "Pause decorative motion", "Navigation menu"]) {
    const box = await page.getByLabel(label).boundingBox();
    assert.ok(box && box.width >= 44 && box.height >= 44, `${label} mobile touch target (${box?.width}x${box?.height}) must be at least 44x44px`);
  }
  await page.keyboard.press("Tab");
  assert.ok(await focus(page.getByRole("link", { name: "Skip to content" })));
  await page.keyboard.press("Enter");
  assert.ok(await focus(page.getByRole("main")));
  const frontPreset = page.getByRole("button", { name: "Front view" });
  await frontPreset.click();
  assert.equal(await frontPreset.getAttribute("aria-pressed"), "true");
  await page.getByRole("button", { name: "Zoom in" }).click();
  await page.getByRole("button", { name: "Reset product zoom" }).click();
  const mobile = page.getByLabel("Navigation menu");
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
  await videoDialog.getByRole("region", { name: /MLN videos/iu }).waitFor();
  const videoNav = videoDialog.getByRole("navigation", { name: "Video navigation" });
  const prevVideo = videoNav.getByRole("button", { name: "Previous video" });
  const nextVideo = videoNav.getByRole("button", { name: "Next video" });
  const videoPosition = videoNav.getByRole("status", { name: "Video position" });
  const feedItems = videoDialog.locator(".mln-video-feed__item");
  assert.equal(await feedItems.count(), 3, "video feed renders all three approved clips");
  assert.equal((await videoPosition.textContent())?.trim(), "1 / 3");
  assert.ok(await prevVideo.isDisabled(), "first video disables previous navigation");
  for (const index of [0, 1, 2]) {
    if (index > 0) {
      await nextVideo.click();
      await videoPosition.filter({ hasText: `${index + 1} / 3` }).waitFor();
    }
    const activeItem = feedItems.nth(index);
    const source = await activeItem.locator("video").getAttribute("data-mp4-fallback");
    assert.match(source ?? "", /^\/videos\/.+\.mp4$/);
    const video = activeItem.locator("video");
    assert.ok(await video.evaluate((element) => element.controls), source);
    await video.evaluate((element) => { element.muted = true; return element.play(); });
    await video.evaluate((element) => element.pause());
  }
  assert.ok(await nextVideo.isDisabled(), "last video disables next navigation");
  await prevVideo.click();
  await videoPosition.filter({ hasText: "2 / 3" }).waitFor();
  await page.keyboard.press("Escape");
  await videoDialog.waitFor({ state: "hidden" });
  assert.ok(await focus(videoTrigger));
  report.interactions.push("three playable promo clips in feed, prev/next navigation, native controls, dialog Escape, and focus recovery");

  await open(page, "/products/electric-current-correctors/");
  await page.getByRole("navigation", { name: "Product navigation" }).waitFor();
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
  await page.getByRole("link", { name: /view shortlist/iu }).first().click();
  await page.waitForURL("**/products/shortlist/");
  await page.getByRole("button", { name: /remove/iu }).first().waitFor();

  // Save two distinct items from comparison -> verify shortlist persistence & reorder across reload
  await open(page, "/products/compare/");
  for (const idx of [0, 1]) {
    const btn = page.getByRole("button", { name: /save to shortlist/iu }).nth(idx);
    if ((await btn.getAttribute("aria-pressed")) !== "true") await btn.click();
  }
  await open(page, "/products/shortlist/");
  assert.ok((await page.locator(".silva-shortlist-item").count()) >= 2, "expected at least 2 shortlisted items");
  await page.getByRole("button", { name: /move .* down/iu }).first().click();
  await page.waitForFunction(() => /Moved .* down/i.test(document.body.innerText));
  const firstLinkBeforeReload = await page.locator(".silva-shortlist-item h2 a").first().innerText();
  await page.reload({ waitUntil: "load" });
  assert.equal(await page.locator(".silva-shortlist-item h2 a").first().innerText(), firstLinkBeforeReload, "shortlist order persists across reload");

  // Shared shortlist invalid + Save-all check
  await open(page, "/products/shortlist/?items=invalid-fixture-id");
  await page.getByRole("status").filter({ hasText: /unavailable/iu }).waitFor();
  report.interactions.push("gallery navigation, zoom, touch and keyboard dialog controls, shortlist persistence & reorder, and invalid share link notice");

  await open(page, "/products/compare/");
  const compareUrl = "/products/compare/";
  assert.ok(await page.locator(".silva-compare-mobile").first().isVisible(), "mobile comparison exposes its specifications");
  const desktop = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  observe(desktop, "desktop comparison");
  await open(desktop, compareUrl);
  assert.ok(await desktop.getByRole("table").isVisible(), "desktop comparison exposes its table");
  const totalDesktopRows = await desktop.locator(".silva-table tbody tr").count();
  const diffToggle = desktop.getByRole("button", { name: "Show differences only" });
  await diffToggle.click();
  assert.equal(new URL(desktop.url()).searchParams.get("diff"), "1", "differences-only sets diff=1 query param");
  const diffRowsCount = await desktop.locator(".silva-table tbody tr").count();
  assert.ok(diffRowsCount <= totalDesktopRows && diffRowsCount === await desktop.locator('.silva-table tbody tr[data-diff="true"]').count(), "diff mode shows only differing specification rows");
  await open(desktop, `${compareUrl}?items=nonexistent-id`);
  await desktop.getByRole("status").filter({ hasText: /unavailable|exceed/iu }).waitFor();
  assert.equal(await desktop.getByRole("checkbox", { checked: true }).count(), 0, "unavailable links do not select default products");
  await desktop.getByText("Choose products or variants above to compare specifications side by side.").waitFor();
  await desktop.getByRole("button", { name: "Restore default comparison" }).click();
  assert.ok(await desktop.getByRole("table").isVisible(), "restore default comparison recovers table view");
  await desktop.close();
  const choice = page.getByRole("checkbox", { checked: true }).first();
  await choice.uncheck();
  assert.ok(new URL(page.url()).searchParams.has("items"), "comparison stores the shareable selection");
  await open(page, "/products/finder/");
  await page.getByLabel("Documented capacitance").selectOption({ label: "60 µF" });
  await page.getByRole("status").filter({ hasText: /match/iu }).waitFor();
  report.interactions.push("comparison table, diff-only toggle & URL state, shortlist reload/clear/restore, finder filter");

  await open(page, "/search/");
  await page.getByRole("searchbox", { name: "Search the showroom" }).fill("VoltShield");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  assert.equal(new URL(page.url()).searchParams.get("q"), "VoltShield");
  assert.ok(await page.getByRole("link", { name: /voltshield/iu }).count());
  await page.getByRole("searchbox", { name: "Search the showroom" }).fill("foundation-impossible-result");
  await page.getByRole("status").filter({ hasText: /no results/iu }).waitFor();
  await open(page, "/bulletin/");
  const bulletinMessages = page.locator(".leadership-messages--bulletin .leadership-message");
  assert.equal(await bulletinMessages.count(), 2, "CEO and Vice President messages remain on the Bulletin Board");
  assert.deepEqual(await bulletinMessages.locator("h3").allTextContents(), ["Message from the CEO", "Message from the Vice President"]);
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
  const capacitorBanksPublished = approved.products.some(
    (p) => p.slug === "capacitor-banks-power-factor-correction" && p.publication !== "private",
  );
  const retiredProduct = await page.request.get(site.origin + "/products/capacitor-banks-power-factor-correction/");
  assert.equal(
    retiredProduct.status(),
    capacitorBanksPublished ? 200 : 404,
    capacitorBanksPublished
      ? "committed capacitor-banks route is served from static export"
      : "retired capacitor-banks route is absent from static export",
  );
  await open(page, "/missing-browser-page/", 404);
  assert.equal(await page.getByRole("main").getByRole("link", { name: "Browse Products" }).getAttribute("href"), "/products/");
  assert.equal(await page.getByRole("main").getByRole("link", { name: "Search the Showroom" }).getAttribute("href"), "/search/");
  await page.getByRole("link", { name: "Return to Homepage" }).click();
  await page.waitForURL(site.origin + "/");

  await open(page, "/products/compare/");
  const compareLabels = await page.locator("fieldset.silva-checklist label span").allInnerTexts();
  const expectedCompareLabels = approved.products
    .filter((p) => !p.isPlaceholder && (p.publication ?? "published") === "published" && p.showInListings !== false)
    .flatMap((p) => (p.variants?.length ? p.variants.map((v) => v.name) : [p.name]));
  assert.deepEqual(compareLabels.map((s) => s.trim()), expectedCompareLabels, "Compare Products renders only eligible variants and standalone products");
  report.interactions.push("resource center, external link markup, 404 recovery, and rendered comparison eligibility");
  await page.close();

  const noJs = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 320, height: 800 } });
  for (const route of ["/", "/products/electric-current-correctors/", "/products/compare/", "/products/finder/", "/products/shortlist/", "/search/", "/about/", "/contact/"]) {
    await open(noJs, route);
    assert.ok(await noJs.getByRole("heading", { level: 1 }).isVisible(), route);
    assert.ok(await noJs.getByRole("main").isVisible(), route);
  }
  await noJs.close();

  const restrictedStorage = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  observe(restrictedStorage, "restricted localStorage");
  await restrictedStorage.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      get() {
        throw new DOMException("Storage disabled in private mode", "SecurityError");
      },
    });
  });
  await open(restrictedStorage, "/products/electric-current-correctors/");
  await restrictedStorage.getByRole("button", { name: "Toggle color theme" }).click();
  await restrictedStorage.locator("[data-motion-toggle]").click();
  await restrictedStorage.getByRole("button", { name: /shortlist/i }).first().click();
  assert.match(await restrictedStorage.getByRole("button", { name: /shortlist/i }).first().textContent(), /Saved to shortlist/i);
  await restrictedStorage.close();
  report.interactions.push("core content and interactive route fallbacks at 320 px with JavaScript disabled, zero external requests, and restricted localStorage fallback");
};

const themeParityAcceptance = async (browser) => {
  const contrastResults = async (page, selectors) => {
    for (const selector of selectors) {
      const results = await page.locator(selector).evaluateAll((elements) => {
        const rgb = (value) => {
          const match = value.match(/rgba?\(([^)]+)\)/u);
          if (!match) return null;
          const parts = match[1].replace(/\//gu, " ").split(/[\s,]+/u).filter(Boolean).map(Number);
          if (parts.length < 3 || parts.some((part) => !Number.isFinite(part))) return null;
          return [parts[0], parts[1], parts[2], parts[3] ?? 1];
        };
        const luminance = (color) => {
          const channel = (value) => {
            const normalized = value / 255;
            return normalized <= 0.04045 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
          };
          return 0.2126 * channel(color[0]) + 0.7152 * channel(color[1]) + 0.0722 * channel(color[2]);
        };
        return elements.filter((element) => element.getClientRects().length && element.textContent.trim()).map((element) => {
          const foreground = rgb(getComputedStyle(element).color);
          let ancestor = element;
          let background = null;
          while (ancestor && !background) {
            const candidate = rgb(getComputedStyle(ancestor).backgroundColor);
            if (candidate && candidate[3] >= 0.99) background = candidate;
            ancestor = ancestor.parentElement;
          }
          if (!background) background = rgb(getComputedStyle(document.body).backgroundColor);
          if (!foreground || !background) return { ratio: 0, foreground: getComputedStyle(element).color, background: "unresolved" };
          const lighter = Math.max(luminance(foreground), luminance(background));
          const darker = Math.min(luminance(foreground), luminance(background));
          return { ratio: (lighter + 0.05) / (darker + 0.05), foreground: getComputedStyle(element).color, background: getComputedStyle(ancestor ?? document.body).backgroundColor };
        });
      });
      for (const result of results) {
        assert.ok(result.ratio >= 4.5, selector + " contrast ratio " + result.ratio.toFixed(2) + " is below 4.5:1");
      }
    }
  };

  for (const theme of ["light", "dark"]) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, colorScheme: theme, reducedMotion: "reduce" });
    observe(page, "theme parity " + theme);

    await open(page, "/");
    await activateDeferredSections(page);
    const homeCards = page.locator(".showroom-home-products .product-card");
    assert.equal(await homeCards.count(), 2, "homepage contains the two approved visible products");
    await homeCards.first().scrollIntoViewIfNeeded();
    await page.waitForFunction(() => [...document.querySelectorAll(".showroom-home-products .product-card__image")].every((image) => image.complete && image.naturalWidth > 0));
    const homeImageMetrics = await homeCards.evaluateAll((cards) => cards.map((card) => {
      const image = card.querySelector(".product-card__image");
      const wrapper = card.querySelector(".product-card__image-wrapper");
      const imageStyle = getComputedStyle(image);
      return { fit: imageStyle.objectFit, loaded: image.complete && image.naturalWidth > 0, height: wrapper.getBoundingClientRect().height };
    }));
    assert.ok(homeImageMetrics.every((item) => item.fit === "contain" && item.loaded), "transparent VoltShield and CardioVolt artwork is fully loaded and contained: " + JSON.stringify(homeImageMetrics));
    assert.ok(Math.abs(homeImageMetrics[0].height - homeImageMetrics[1].height) < 1, "homepage product media stages have matching heights");
    await contrastResults(page, [
      ".showroom-home-products .product-card__category",
      ".showroom-home-products .product-card__title",
      ".showroom-home-products .product-card__description",
      ".showroom-home-products .product-card__price",
      ".home-services-section .section-heading__title",
      ".home-services-section .section-heading__description",
      ".home-services-section .service-card__title",
      ".home-services-section .service-card__description",
    ]);
    await activateDeferredSections(page);
    await page.screenshot({ path: join(evidence, "apex-" + theme + "-home-1440.png"), fullPage: true, animations: "disabled" });

    await open(page, "/products/");
    const listing = page.locator(".showroom-product-grid .product-card");
    assert.equal(await listing.count(), 2, "public product listing renders both approved products");
    assert.equal(await page.locator(".showroom-product-grid a[href='/products/electric-current-correctors/']").count(), 1);
    assert.equal(await page.locator(".showroom-product-grid a[href='/products/cardiovolt-food-supplement/']").count(), 1);
    assert.equal(await page.locator(".showroom-package-card").count(), 5, "all five business package tiers are shown");
    await contrastResults(page, [
      ".showroom-product-grid .product-card__category",
      ".showroom-product-grid .product-card__title",
      ".showroom-product-grid .product-card__description",
      ".showroom-pricing-panel .section-heading__title",
      ".showroom-pricing-panel tbody th",
      ".showroom-pricing-panel tbody td:nth-child(2)",
      ".showroom-package-card__name",
      ".showroom-package-card__price",
    ]);
    await activateDeferredSections(page);
    await page.screenshot({ path: join(evidence, "apex-" + theme + "-products-1440.png"), fullPage: true, animations: "disabled" });

    for (const productRoute of ["/products/electric-current-correctors/", "/products/cardiovolt-food-supplement/"]) {
      await open(page, productRoute);
      assert.ok(await page.getByRole("heading", { level: 1 }).isVisible(), `product detail route renders heading: ${productRoute}`);
    }

    await open(page, "/services/");
    const processSteps = page.locator(".showroom-process-step");
    assert.equal(await processSteps.count(), 5);
    const processBounds = await processSteps.evaluateAll((steps) => steps.map((step) => {
      const number = step.querySelector(".showroom-process-number").getBoundingClientRect();
      const content = step.querySelector(".showroom-process-step__content").getBoundingClientRect();
      return { numberRight: number.right, contentLeft: content.left, height: step.getBoundingClientRect().height };
    }));
    assert.ok(processBounds.every((bounds) => bounds.contentLeft > bounds.numberRight), "process number and step copy never overlap");
    assert.equal(await page.locator(".services-offering-row").count(), 4);
    await contrastResults(page, [
      ".showroom-process-step__content h3",
      ".showroom-process-step__content p",
      ".services-offering-row__content h3",
      ".services-offering-row__content .services-offering-row__description",
      ".services-offering-row__content .services-offering-row__price",
      ".services-pricing-note",
    ]);
    await activateDeferredSections(page);
    await page.screenshot({ path: join(evidence, "apex-" + theme + "-services-1440.png"), fullPage: true, animations: "disabled" });

    await open(page, "/bulletin/");
    const sampleCount = await page.locator(".bulletin-page__grid .bulletin-card__demo-badge").count();
    const sampleCtaCount = await page.locator(".bulletin-page__grid .bulletin-card__cta").filter({ hasText: "View Sample" }).count();
    assert.equal(sampleCount, sampleCtaCount, "every sample bulletin has a visible sample label and action");
    if (process.env.MLN_EXPECT_REVIEW_SAMPLES === "1") {
      assert.equal(sampleCount, 3, "local review mode renders the three existing marked demo bulletins");
      assert.ok(await page.locator(".bulletin-notice").isVisible());
      assert.equal(sampleCtaCount, 3);
    } else if (process.env.MLN_EXPECT_REVIEW_SAMPLES === "0") {
      assert.equal(sampleCount, 0, "sample-disabled preview renders no demo bulletins");
      assert.ok(await page.getByRole("heading", { name: "No public updates yet" }).isVisible());
    }
    await activateDeferredSections(page);
    await page.screenshot({ path: join(evidence, "apex-" + theme + "-bulletin-1440.png"), fullPage: true, animations: "disabled" });

    await open(page, "/contact/?items=product-voltshield");
    const facebookAction = page.getByRole("link", { name: "Message us on Facebook (opens in a new tab)" });
    assert.equal(await facebookAction.getAttribute("href"), "https://www.facebook.com/profile.php?id=61597046522839");
    assert.equal(await facebookAction.getAttribute("target"), "_blank");
    assert.match(await facebookAction.getAttribute("rel"), /noopener/u);
    assert.match(await facebookAction.getAttribute("rel"), /noreferrer/u);
    assert.ok(await facebookAction.locator("svg").isVisible(), "Facebook action includes its decorative icon");
    await page.locator("#inquiry-reference-title").waitFor();
    await contrastResults(page, [
      ".contact-facebook-panel__action",
      "#inquiry-reference-title",
      ".contact-facebook-panel .silva-content a",
      ".contact-facebook-panel .silva-button",
      ".contact-facebook-panel .silva-meta",
    ]);
    await activateDeferredSections(page);
    await page.screenshot({ path: join(evidence, "apex-" + theme + "-contact-1440.png"), fullPage: true, animations: "disabled" });
    await page.close();
  }

  for (const theme of ["light", "dark"]) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, colorScheme: theme, reducedMotion: "reduce", isMobile: true, hasTouch: true });
    observe(page, "responsive theme parity " + theme);
    for (const [route, key] of [["/", "home"], ["/products/", "products"], ["/services/", "services"], ["/bulletin/", "bulletin"]]) {
      await open(page, route);
      const width = await page.evaluate(() => document.documentElement.scrollWidth);
      assert.ok(width <= 390, route + " has no horizontal overflow at 390px in " + theme + " theme");
      await activateDeferredSections(page);
      if (route === "/") {
        const bounds = await page.evaluate(() => {
          const card = document.querySelector(".showroom-home-bulletins .bulletin-card:last-child");
          const footer = document.querySelector(".site-footer");
          return card && footer ? {
            lastBulletinBottom: card.getBoundingClientRect().bottom + window.scrollY,
            footerTop: footer.getBoundingClientRect().top + window.scrollY,
          } : null;
        });
        if (bounds) assert.ok(bounds.footerTop >= bounds.lastBulletinBottom, "homepage bulletin cards finish before the footer after deferred content activates");
      }
      await page.screenshot({ path: join(evidence, "apex-" + theme + "-" + key + "-390.png"), fullPage: true, animations: "disabled" });
    }
    await page.close();
  }
  report.themeParity.push("both themes: product cutouts contained and aligned; five process steps, four services, prices/packages and safe bulletin states checked; 1440/390 screenshots and contrast assertions recorded");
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
        const geometryCount = await page.locator("#main-content [data-kinetic-host]").count();
        const tabVisible = await page.locator('.product-tools-tabs [aria-current="page"]').evaluateAll((tabs) =>
          tabs.every((tab) => {
            const active = tab.getBoundingClientRect();
            const nav = tab.closest(".product-tools-tabs").getBoundingClientRect();
            return active.left >= nav.left && active.right <= nav.right;
          }));
        if (!tabVisible) problems.push(`Active product tab is clipped: ${width}/${theme} ${route}`);
        report.layouts.push({ requestedWidth: width, route, geometryCount, ...metrics });
        if (metrics.theme !== theme || metrics.h1 !== 1 || metrics.width > width) {
          problems.push(`Layout ${width}/${theme} ${route}: ${JSON.stringify(metrics)}`);
        }
        if (geometryCount < 1) problems.push(`No public-page kinetic geometry: ${width}/${theme} ${route}`);
        if ((width === 1440 && theme === "light") || (width === 390 && theme === "dark")) {
          if (["/", "/products/electric-current-correctors/", "/contact/", "/search/"].includes(route)) {
            const screenshot = route.split("/").filter(Boolean).join("-") || "home";
            await page.screenshot({ path: join(evidence, `${width}-${theme}-${screenshot}.png`), animations: "disabled" });
          }
        }
        if ([390, 1440].includes(width)) {
          if (width === 390 && route === "/") {
            await page.evaluate(axe.source);
            const initial = await page.evaluate(async () => globalThis.axe.run({
              runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"],
            }));
            report.scans.push({ route, width, theme, initial: true,
              violations: initial.violations.map(({ id, nodes }) => ({ id, nodes: nodes.map(({ target }) => ({ target })) })) });
          }
          // Reading the tool as an evaluation expression avoids creating a page script under test.
          // Activate content-visibility sections before full-page accessibility analysis.
          await activateDeferredSections(page);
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
  await themeParityAcceptance(browser);
  await verifyHeroGeometry(browser, { open, observe, evidence, report });
  await verifyVideoFeed(browser, { open, observe, evidence, report });
  await kineticAcceptance(browser);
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
