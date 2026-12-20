import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright-core";
import axe from "axe-core";
import { serveStatic } from "./serve-static.mjs";

const evidence = process.env.MLN_JOURNEY_EVIDENCE_DIR;
if (evidence) await mkdir(evidence, { recursive: true });
const site = await serveStatic();
let browser;
const errors = [];
const checks = [];
const observe = (page) => {
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (entry) => { if (entry.type() === "error") errors.push(entry.text()); });
};
const open = async (page, route) => {
  const response = await page.goto(site.origin + route, { waitUntil: "networkidle" });
  assert.equal(response.status(), 200, route);
};
const screenshot = async (page, name) => {
  if (evidence) await page.screenshot({ path: path.join(evidence, name) });
};
try {
  browser = await chromium.launch({ channel: process.env.MLN_BROWSER_CHANNEL || "chrome" });
  const noJs = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  await open(noJs, "/");
  const menu = noJs.getByLabel("Navigation menu");
  await menu.focus();
  await noJs.keyboard.press("Enter");
  const mobileNav = noJs.getByRole("navigation", { name: "Mobile primary navigation" });
  await mobileNav.waitFor();
  await noJs.keyboard.press("Tab");
  const firstLink = mobileNav.getByRole("link", { name: "Home" });
  assert.ok(await firstLink.evaluate((el) => el === document.activeElement));
  assert.notEqual(await firstLink.evaluate((el) => getComputedStyle(el).outlineStyle), "none");
  await screenshot(noJs, "showroom-mobile-menu-no-js.png");
  await mobileNav.getByRole("link", { name: "Services" }).click();
  assert.equal(new URL(noJs.url()).pathname, "/services/");
  await noJs.getByLabel("Navigation menu").click();
  await noJs.getByRole("navigation", { name: "Mobile primary navigation" }).getByRole("link", { name: "Contact Us" }).click();
  assert.equal(new URL(noJs.url()).pathname, "/contact/");
  await noJs.getByRole("heading", { level: 1 }).waitFor();
  await noJs.close();
  checks.push("No-JavaScript mobile menu, keyboard focus and services/contact navigation");

  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: "reduce" });
  observe(mobile);
  await open(mobile, "/");
  const toggle = mobile.getByLabel("Navigation menu");
  const accessibility = await mobile.context().newCDPSession(mobile);
  const menuState = async () => {
    const tree = await accessibility.send("Accessibility.getFullAXTree");
    const node = tree.nodes.find((item) => item.name?.value === "Navigation menu");
    assert.equal(node?.role?.value, "DisclosureTriangle");
    return node.properties.find((property) => property.name === "expanded")?.value.value;
  };
  assert.equal(await menuState(), false);
  await toggle.tap();
  assert.equal(await menuState(), true);
  await accessibility.detach();
  await mobile.getByRole("navigation", { name: "Mobile primary navigation" }).waitFor();
  await mobile.keyboard.press("Escape");
  assert.ok(await toggle.evaluate((el) => el === document.activeElement));
  assert.equal(await mobile.locator(".mobile-navigation").evaluate((el) => el.open), false);
  assert.ok(await mobile.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches));
  await mobile.getByRole("link", { name: "Explore VoltShield" }).click();
  await mobile.waitForURL("**/products/electric-current-correctors/");
  await mobile.getByRole("heading", { level: 1, name: /VoltShield/i }).waitFor();
  const productNav = mobile.getByRole("navigation", { name: "Product navigation" });
  await productNav.getByRole("link", { name: "Compare Products" }).tap();
  await mobile.waitForURL("**/products/compare/");
  const card = mobile.getByRole("checkbox", { name: /CardioVolt/i });
  await card.check();
  assert.ok(await card.isChecked());
  await mobile.getByRole("checkbox", { name: "30 µF" }).uncheck();
  await open(mobile, "/products/finder/");
  await mobile.getByLabel("Documented capacitance").selectOption({ label: "60 µF" });
  await mobile.getByRole("status").filter({ hasText: /match/i }).waitFor();
  await open(mobile, "/search/");
  const search = mobile.getByRole("searchbox", { name: "Search the showroom" });
  await search.fill("VoltShield");
  await mobile.getByRole("button", { name: "Search", exact: true }).click();
  assert.ok(await mobile.getByRole("link", { name: /VoltShield/i }).count());
  for (const value of [30, 60, 120]) {
    await search.fill(`VoltShield ${value} µF`);
    const result = mobile.locator(".silva-list h2 a").first();
    await result.waitFor();
    assert.equal(await result.getAttribute("href"), `/products/electric-current-correctors/#variant-${value}-uf`);
  }
  await search.fill("CardioVolt");
  await mobile.locator(".silva-list h2 a").first().waitFor();
  assert.match(await mobile.locator(".silva-list h2 a").first().getAttribute("href"), /cardiovolt/);
  await search.fill("VoltSheild");
  await mobile.getByRole("button", { name: "voltshield", exact: true }).tap();
  assert.equal(await search.inputValue(), "voltshield");
  await search.fill("no-matching-fixture-xyz");
  await mobile.getByRole("status").filter({ hasText: /no results/i }).waitFor();
  await search.fill("");
  await mobile.getByLabel("Suggested searches").waitFor();
  await open(mobile, "/products/compare/?items=withdrawn-fixture");
  await mobile.getByText("Choose products or variants above to compare specifications side by side.").waitFor();
  assert.equal(await mobile.getByRole("checkbox", { checked: true }).count(), 0);
  await open(mobile, "/products/shortlist/");
  await mobile.getByText("Your shortlist is empty.").waitFor();
  await open(mobile, "/resources/");
  await mobile.getByRole("heading", { name: "Resource Center" }).waitFor();
  await mobile.getByRole("link", { name: "Contact MLN" }).waitFor();
  await mobile.close();
  checks.push("Touch discovery, detail, comparison, finder, search, resource availability and reduced motion");

  const desktop = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  observe(desktop);
  const routes = ["/", "/products/", "/products/electric-current-correctors/", "/products/compare/", "/search/", "/resources/", "/services/", "/contact/"];
  let scans = 0;
  for (const route of routes) {
    await open(desktop, route);
    await desktop.getByRole("main").waitFor();
    await desktop.getByRole("heading", { level: 1 }).waitFor();
    await desktop.evaluate(axe.source);
    const violations = await desktop.evaluate(() => window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] } }).then((result) => result.violations.map((item) => item.id)));
    assert.deepEqual(violations, [], route + " accessibility violations");
    scans++;
  }
  const nav = desktop.getByRole("navigation", { name: "Primary navigation", exact: true });
  await nav.getByRole("link", { name: "Services" }).click();
  await desktop.waitForURL("**/services/");
  await nav.getByRole("link", { name: "Contact Us" }).click();
  await desktop.waitForURL("**/contact/");
  await desktop.keyboard.press("Tab");
  await desktop.getByRole("link", { name: "Skip to content" }).focus();
  await desktop.keyboard.press("Enter");
  assert.ok(await desktop.getByRole("main").evaluate((el) => el === document.activeElement));
  checks.push("Desktop navigation, skip link and " + scans + " automated accessibility scans");

  const zoom = await browser.newPage({ viewport: { width: 320, height: 568 }, reducedMotion: "reduce" });
  observe(zoom);
  for (const route of routes) {
    await open(zoom, route);
    await zoom.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
    const size = await zoom.evaluate(() => ({
      width: document.documentElement.scrollWidth, viewport: innerWidth,
      controls: [...document.querySelectorAll("header a, header button, header summary")]
        .filter((el) => el.getBoundingClientRect().width > 0)
        .map((el) => ({ left: el.getBoundingClientRect().left, right: el.getBoundingClientRect().right })),
    }));
    assert.ok(size.width <= size.viewport, route + " overflows at enlarged text: " + size.width);
    assert.ok(size.controls.every((rect) => rect.left >= 0 && rect.right <= size.viewport + 1), route + " header controls clipped");
  }
  await zoom.getByLabel("Navigation menu").focus();
  await zoom.keyboard.press("Enter");
  await screenshot(zoom, "showroom-mobile-enlarged-menu.png");
  await zoom.close();
  assert.deepEqual(errors, [], "browser console and page errors");
  checks.push("320px reflow at 200% root text size on " + routes.length + " routes");
  console.log(JSON.stringify({ browser: browser.version(), checks, errors: errors.length }, null, 2));
} finally {
  await browser?.close();
  await site.close();
}
