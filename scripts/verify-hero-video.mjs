import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";
import { serveStatic } from "./serve-static.mjs";

const approved = JSON.parse(await readFile(new URL("../src/content/approved.json", import.meta.url), "utf8"));
const overlaps = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

export const HERO_VIEWPORT_WIDTHS = [320, 375, 390, 430, 700, 701, 768, 1023, 1024, 1100, 1280, 1366, 1440, 1920];
export const HERO_THEMES = ["light", "dark"];

async function waitForClipSettled(page, pos, targetIndex) {
  const expectedText = `${targetIndex + 1} / 3`;
  await pos.filter({ hasText: expectedText }).waitFor({ timeout: 5000 });
  await page.waitForFunction(
    ({ index, expected }) => {
      const feed = document.querySelector(".mln-video-feed");
      const status = document.querySelector('output[aria-label="Video position"]');
      if (!feed || !status) return false;
      const targetTop = index * feed.clientHeight;
      return Math.abs(feed.scrollTop - targetTop) <= 2 && status.textContent?.trim() === expected;
    },
    { index: targetIndex, expected: expectedText },
    { timeout: 5000 },
  );
  // Confirm IntersectionObserver does not emit a stale index on subsequent animation frames.
  const settledText = await page.evaluate(
    () =>
      new Promise((resolveFrame) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            resolveFrame(document.querySelector('output[aria-label="Video position"]')?.textContent?.trim() ?? "");
          });
        });
      }),
  );
  assert.equal(settledText, expectedText, `Video position bounced after settling on clip ${expectedText}: got "${settledText}"`);
}

export async function verifyHeroGeometry(browser, { open, observe, evidence, report }) {
  for (const theme of HERO_THEMES) {
    for (const width of HERO_VIEWPORT_WIDTHS) {
      const height = width <= 430 ? 844 : width === 768 ? 1024 : width === 1280 ? 800 : 900;
      const isMobile = width <= 430;
      const page = await browser.newPage({
        viewport: { width, height },
        colorScheme: theme,
        reducedMotion: "reduce",
        isMobile,
        hasTouch: isMobile,
      });
      observe(page, `hero geometry ${width} ${theme}`);
      let geometry = null;
      let detailInset = null;
      let searchWrap = null;
      try {
        await open(page, "/");
        const modelArt = await page.evaluate(() => ({
          carton: getComputedStyle(document.querySelector(".hero-product-stage")).getPropertyValue("--carton-reference-image"),
          windowUnit: document.querySelector(".reference-carton__product")?.getAttribute("src") ?? "",
        }));
        assert.match(modelArt.carton, /voltshield-carton-reference\.png/u, "the 3D carton uses its multi-view reference sheet");
        assert.match(modelArt.windowUnit, /voltshield-package-window-unit\.webp/u, "the display window uses the standalone device artwork");
        const windowUnitLoaded = await page.locator(".reference-carton__product").evaluate((image) => image.complete && image.naturalWidth > 0);
        assert.ok(windowUnitLoaded, "the product artwork inside the carton window loads");
        geometry = await page.evaluate(() => {
          const box = (selector) => {
            const el = document.querySelector(selector);
            if (!el) return null;
            const r = el.getBoundingClientRect();
            return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height };
          };
          return {
            scrollWidth: document.documentElement.scrollWidth,
            innerWidth: window.innerWidth,
            stage: box(".hero-product-stage"),
            dock: box(".hero-video-dock__trigger"),
            viewer: box(".hero-product-stage__viewer"),
            viewControls: box(".hero-product-stage__view-controls"),
            viewButtons: [...document.querySelectorAll(".hero-product-stage__view-controls button")].map((button) => {
              const r = button.getBoundingClientRect();
              return { label: button.textContent.trim(), left: r.left, right: r.right, width: r.width, clientWidth: button.clientWidth, scrollWidth: button.scrollWidth };
            }),
            zoomControls: box(".hero-product-stage__zoom-controls"),
            caption: box(".hero-product-stage__caption"),
            signature: box(".hero-section__signature"),
            footerInner: box(".site-footer__inner"),
            actions: [...document.querySelectorAll(".hero-section__actions a")].map((el) => {
              const r = el.getBoundingClientRect();
              return { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
            }),
          };
        });
        assert.ok(geometry.scrollWidth <= geometry.innerWidth, `Horizontal overflow at ${width}/${theme}: ${geometry.scrollWidth} > ${geometry.innerWidth}`);
        assert.ok(
          geometry.dock && geometry.viewer && geometry.viewControls && geometry.zoomControls && geometry.caption && geometry.footerInner,
          `Missing hero or footer elements at ${width}/${theme}`,
        );
        for (const action of geometry.actions) {
          assert.ok(!overlaps(geometry.dock, action), `hero video dock overlaps CTA at ${width}/${theme}`);
        }
        assert.ok(!overlaps(geometry.dock, geometry.viewer), `hero video dock overlaps 3D viewer at ${width}/${theme}`);
        assert.ok(!overlaps(geometry.dock, geometry.viewControls), `hero video dock overlaps view presets at ${width}/${theme}`);
        assert.ok(!overlaps(geometry.dock, geometry.zoomControls), `hero video dock overlaps zoom controls at ${width}/${theme}`);
        assert.ok(geometry.viewControls.top >= geometry.viewer.bottom - 1, `view controls sit below 3D viewer at ${width}/${theme}`);
        assert.ok(geometry.zoomControls.top >= geometry.viewer.bottom - 1, `zoom controls sit below 3D viewer at ${width}/${theme}`);
        assert.ok(!overlaps(geometry.viewControls, geometry.zoomControls), `view and zoom controls do not overlap at ${width}/${theme}`);
        assert.equal(geometry.viewButtons.length, 3, `all three view presets render at ${width}/${theme}`);
        for (const button of geometry.viewButtons) {
          assert.ok(button.width >= 44, `${button.label} view has a usable target at ${width}/${theme}: ${button.width}px`);
          assert.ok(button.scrollWidth <= button.clientWidth + 1, `${button.label} label fits its control at ${width}/${theme}`);
        }
        for (let index = 1; index < geometry.viewButtons.length; index += 1) {
          assert.ok(geometry.viewButtons[index].left - geometry.viewButtons[index - 1].right >= 3, `view controls have visible spacing at ${width}/${theme}`);
        }
        assert.ok(geometry.viewControls.right <= width && geometry.zoomControls.right <= width, `hero controls stay within viewport at ${width}/${theme}`);
        if (width === 1100) {
          assert.ok(geometry.stage.width <= 512, `1100px custom viewport exercises the narrow-stage layout: ${geometry.stage.width}px`);
          assert.ok(geometry.zoomControls.top >= geometry.viewControls.bottom - 1, `narrow stage stacks view and zoom rows at ${width}/${theme}`);
        }
        assert.ok(geometry.footerInner.left >= 16 && geometry.innerWidth - geometry.footerInner.right >= 16, `footer gutter missing at ${width}/${theme}`);
        if (width >= 1280) {
          assert.ok(
            geometry.caption.bottom <= height,
            `hero product caption fits above fold at ${width}x${height}/${theme} (bottom=${geometry.caption.bottom})`,
          );
        }
        if (theme === "dark" && [390, 768, 1280, 1366].includes(width)) {
          await page.screenshot({ path: join(evidence, `hero-geometry-${width}.png`), animations: "disabled" });
        }
        if (width === 390 && theme === "dark") {
          await open(page, "/about/");
          const renderedLeaders = await page.locator(".showroom-leader h3").allTextContents();
          assert.deepEqual(renderedLeaders, approved.aboutPage.leadership.map(({ name }) => name), "all approved leadership profiles remain visible");
          const aboutMessages = page.locator(".leadership-messages--about .leadership-message");
          assert.equal(await aboutMessages.count(), 2, "CEO and Vice President messages remain on About Us");
          assert.deepEqual(await aboutMessages.locator("h3").allTextContents(), ["Message from the CEO", "Message from the Vice President"]);
          assert.equal(await page.locator(".showroom-about-video video").getAttribute("data-hls-src"), "/videos/hls/mln-company-promo/index.m3u8");
        }

        await open(page, "/products/electric-current-correctors/");
        detailInset = await page.evaluate(() => {
          const inner = document.querySelector(".product-detail-hero__inner");
          const r = inner.getBoundingClientRect();
          return { left: r.left, rightGap: window.innerWidth - r.right };
        });
        assert.ok(detailInset.left >= 16 && detailInset.rightGap >= 16, `product detail hero keeps horizontal gutter at ${width}/${theme}: ${JSON.stringify(detailInset)}`);

        await open(page, "/search/");
        searchWrap = await page.evaluate(() => {
          const title = document.querySelector(".page-hero__title");
          const r = title.getBoundingClientRect();
          return { width: r.width, left: r.left };
        });
        assert.ok(searchWrap.width >= 200 && searchWrap.left >= 16, `search hero keeps container width and gutter at ${width}/${theme}: ${JSON.stringify(searchWrap)}`);

        report.heroGeometry?.push({
          width,
          theme,
          captionBottom: Math.round(geometry.caption.bottom),
          detailLeft: Math.round(detailInset.left),
          footerLeft: Math.round(geometry.footerInner.left),
          ok: true,
        });
      } catch (error) {
        await page.screenshot({ path: join(evidence, `fail-hero-${width}-${theme}.png`), animations: "disabled" }).catch(() => {});
        throw new Error(`Hero geometry failure at ${width}/${theme}: ${error.message}; metrics=${JSON.stringify({ geometry, detailInset, searchWrap })}`);
      } finally {
        await page.close();
      }
    }
  }
  report.themeParity?.push("hero video dock, 3D viewer controls, above-fold caption, and container gutters verified across 320-1920px (light/dark, 24 combos)");
}

export async function verifyVideoFeed(browser, { open, observe, evidence, report }) {
  for (const motion of ["no-preference", "reduce"]) {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 800 },
      colorScheme: "dark",
      reducedMotion: motion,
    });
    observe(page, `video feed ${motion}`);
    const initialMediaRequests = [];
    const onInitialRequest = (request) => {
      if (/\.(?:mp4|m3u8|m4s)(?:\?|$)/iu.test(request.url())) initialMediaRequests.push(request.url());
    };
    page.on("request", onInitialRequest);
    try {
      await open(page, "/");
      assert.equal(initialMediaRequests.length, 0, `No video media requests should fire before opening the video modal (${motion}): ${initialMediaRequests.join(", ")}`);
      page.off("request", onInitialRequest);
      const trigger = page.getByRole("button", { name: /open the modern life network video/iu });
      const dialog = page.getByRole("dialog");
      const feed = dialog.locator(".mln-video-feed");
      const nav = dialog.getByRole("navigation", { name: "Video navigation" });
      const prevBtn = nav.getByRole("button", { name: "Previous video" });
      const nextBtn = nav.getByRole("button", { name: "Next video" });
      const pos = nav.getByRole("status", { name: "Video position" });
      const items = dialog.locator(".mln-video-feed__item");
      if (motion === "no-preference") {
        // Confirm mobile 390x844 video trigger is not intercepted by decorative hero orbit layers.
        const mobilePage = await browser.newPage({ viewport: { width: 390, height: 844 }, colorScheme: "dark", reducedMotion: motion, isMobile: true, hasTouch: true });
        observe(mobilePage, "mobile video trigger 390");
        await open(mobilePage, "/");
        await mobilePage.getByRole("button", { name: /open the modern life network video/iu }).click();
        await mobilePage.locator("#hero-company-video-dialog[open]").waitFor();
        await mobilePage.keyboard.press("Escape");
        await mobilePage.close();
      }

      // 1. Open modal, verify initial clip, native controls, playback, navigate to clip 2, Escape + focus recovery
      await trigger.click();
      await dialog.waitFor();
      await dialog.getByRole("region", { name: /MLN videos/iu }).waitFor();
      assert.equal(await items.count(), 3, "video feed renders all three approved clips");
      await waitForClipSettled(page, pos, 0);
      assert.ok(await prevBtn.isDisabled(), `first clip disables previous navigation (${motion})`);
      assert.ok(!(await nextBtn.isDisabled()), `first clip enables next navigation (${motion})`);

      const mediaRequests = [];
      page.on("request", (request) => {
        const pathname = new URL(request.url()).pathname;
        if (/\.(?:mp4|m3u8|m4s)$/iu.test(pathname)) mediaRequests.push(pathname);
      });
      for (const index of [0, 1, 2]) {
        if (index > 0) {
          await nextBtn.click();
          await waitForClipSettled(page, pos, index);
        }
        const activeItem = items.nth(index);
        const video = activeItem.locator("video");
        const hlsSource = await video.getAttribute("data-hls-src");
        const mp4Fallback = await video.getAttribute("data-mp4-fallback");
        assert.match(hlsSource ?? "", /^\/videos\/hls\/.+\/index\.m3u8$/u, `clip ${index + 1} exposes a static HLS playlist`);
        assert.match(mp4Fallback ?? "", /^\/videos\/.+\.mp4$/u, `clip ${index + 1} retains its MP4 fallback`);
        assert.ok(await video.evaluate((el) => el.controls), `clip ${index + 1} exposes native controls`);
        await video.evaluate((el) => {
          el.muted = true;
          return el.play();
        });
        await page.waitForFunction((clipIndex) => {
          const current = document.querySelector(`[data-clip-index="${clipIndex}"] video`);
          return current instanceof HTMLVideoElement && current.currentTime > 0.25;
        }, index, { timeout: 15_000 });
        await video.evaluate((el) => el.pause());
      }
      assert.ok(mediaRequests.some((path) => path.endsWith(".m3u8")), "the feed requests static HLS playlists");
      assert.ok(mediaRequests.some((path) => path.endsWith(".m4s")), "the feed requests static media segments");
      assert.ok(!mediaRequests.some((path) => /^\/videos\/[^/]+\.mp4$/u.test(path)), "normal feed playback does not request Worker-routed MP4s");
      assert.ok(await nextBtn.isDisabled(), `last clip disables next navigation (${motion})`);

      await prevBtn.click();
      await waitForClipSettled(page, pos, 1);
      await page.keyboard.press("Escape");
      await dialog.waitFor({ state: "hidden" });
      assert.ok(await trigger.evaluate((el) => el === document.activeElement), `Escape restores focus (${motion})`);

      // 2. Reopen modal: verify selectedIndex resets to 1 / 3 and scrollTop === 0
      await trigger.click();
      await dialog.waitFor();
      await waitForClipSettled(page, pos, 0);
      assert.ok(await prevBtn.isDisabled(), `reopened modal resets to first clip (${motion})`);

      // 3. Rapid double-next and rapid double-prev navigation
      await nextBtn.click();
      await nextBtn.click();
      await waitForClipSettled(page, pos, 2);
      assert.ok(await nextBtn.isDisabled(), `rapid double-next settles at last clip (${motion})`);

      await prevBtn.click();
      await prevBtn.click();
      await waitForClipSettled(page, pos, 0);
      assert.ok(await prevBtn.isDisabled(), `rapid double-prev settles at first clip (${motion})`);

      // 4. Manual scroll sync inside .mln-video-feed via IntersectionObserver
      await feed.evaluate((el) => {
        el.scrollTop = el.clientHeight;
      });
      await waitForClipSettled(page, pos, 1);
      await feed.evaluate((el) => {
        el.scrollTop = el.clientHeight * 2;
      });
      await waitForClipSettled(page, pos, 2);

      // 5. Final Escape dismissal & focus restoration
      await page.keyboard.press("Escape");
      await dialog.waitFor({ state: "hidden" });
      assert.ok(await trigger.evaluate((el) => el === document.activeElement), `final Escape restores focus (${motion})`);

      report.videoFeed?.push({ motion, passed: true });
    } catch (error) {
      await page.screenshot({ path: join(evidence, `fail-video-${motion}.png`), animations: "disabled" }).catch(() => {});
      const diag = await page
        .evaluate(() => {
          const feedEl = document.querySelector(".mln-video-feed");
          const statusEl = document.querySelector('output[aria-label="Video position"]');
          return {
            scrollTop: feedEl?.scrollTop ?? null,
            clientHeight: feedEl?.clientHeight ?? null,
            status: statusEl?.textContent?.trim() ?? null,
          };
        })
        .catch(() => ({}));
      throw new Error(`Video feed failure (${motion}): ${error.message}; diag=${JSON.stringify(diag)}`);
    } finally {
      await page.close();
    }
  }
  report.interactions?.push("video feed initial state, native controls, reopen reset, rapid prev/next, manual scroll sync, Escape focus recovery (no-preference & reduce)");
}

async function runStandalone() {
  const evidence = resolve(process.env.MLN_BROWSER_EVIDENCE_DIR ?? ".atlas/mission-004/hero-video");
  await mkdir(evidence, { recursive: true });
  const site = await serveStatic();
  const report = { heroGeometry: [], videoFeed: [], themeParity: [], interactions: [], problems: [] };
  const observe = (page, label) => {
    page.on("pageerror", (error) => report.problems.push(`${label}: ${error.message}`));
    page.on("console", (message) => {
      if (message.type() === "error" || /content.security.policy/iu.test(message.text())) {
        report.problems.push(`${label}: ${message.text()}`);
      }
    });
    page.on("response", (response) => {
      if (response.status() >= 400 && response.request().resourceType() !== "document") {
        report.problems.push(`${label}: ${response.status()} ${new URL(response.url()).pathname}`);
      }
    });
  };
  const open = async (page, route, status = 200) => {
    const response = await page.goto(site.origin + route, { waitUntil: "load" });
    assert.equal(response.status(), status, route);
    await page.evaluate(() => document.fonts.ready);
  };

  let browser;
  try {
    browser = await chromium.launch({ channel: process.env.MLN_BROWSER_CHANNEL || "chrome" });
    report.version = browser.version();
    await verifyHeroGeometry(browser, { open, observe, evidence, report });
    await verifyVideoFeed(browser, { open, observe, evidence, report });
  } catch (error) {
    report.problems.push(error.stack ?? error.message);
  } finally {
    await browser?.close();
    await site.close();
    await writeFile(join(evidence, "results.json"), JSON.stringify(report, null, 2) + "\n", "utf8");
    console.log(
      `Hero & video verification (${report.version ?? "unknown"}): ${report.heroGeometry.length} geometry checks, ${report.videoFeed.length} video-feed motion modes, ${report.problems.length} errors.`,
    );
    if (report.problems.length) {
      for (const message of [...new Set(report.problems)].slice(0, 12)) console.error(message);
      process.exitCode = 1;
    }
  }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  await runStandalone();
}
