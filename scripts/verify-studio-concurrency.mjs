import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { chromium } from "playwright-core";
import { contentPath, saveJson } from "../studio/core.mjs";
import { startStudio } from "../studio/server.mjs";

const dir = await mkdtemp(path.join(os.tmpdir(), "mln-studio-concurrent-browser-"));
const root = path.join(dir, "source");
const state = path.join(dir, "private");
const base = {
  schemaVersion: 1, company: { name: "Fixture" }, navigation: [], homepage: {}, aboutPage: {},
  contactPage: {}, productsPage: {}, servicesPage: {}, bulletinPage: {}, settings: {},
  products: [{ id: "alpha", name: "Alpha" }, { id: "beta", name: "Beta" }],
  services: [], bulletins: [], resources: [],
};
let studio, browser;
try {
  await saveJson(path.join(root, contentPath), base);
  studio = await startStudio({ root, state });
  browser = await chromium.launch({ channel: process.env.MLN_BROWSER_CHANNEL || "chrome" });
  const context = await browser.newContext({ acceptDownloads: true });
  const first = await context.newPage();
  const second = await context.newPage();
  await first.goto(studio.loginUrl);
  await first.goto(studio.origin + "/#products");
  await second.goto(studio.origin + "/#products");
  const name = (page) => page.locator('input[name="name"]');
  const saved = (page) => page.waitForFunction(() => document.querySelector("#global-save-status")?.getAttribute("data-save-pill") === "saved");
  const recovery = (page) => page.getByRole("region", { name: "Draft recovery" });
  const select = async (page, label, expected = label) => {
    await page.locator(".record-button").filter({ hasText: label }).click();
    await page.waitForFunction((value) => document.querySelector('input[name="name"]')?.value === value, expected);
  };
  await Promise.all([name(first).waitFor(), name(second).waitFor()]);
  await name(first).fill("Alpha first");
  await saved(first);
  await name(second).fill("Alpha second");
  await recovery(second).waitFor();
  await second.getByRole("button", { name: "Combine with saved draft" }).click();
  await second.waitForFunction(() => document.querySelector("#notice")?.textContent.includes("Both tabs changed"));
  const downloaded = second.waitForEvent("download");
  await second.getByRole("button", { name: "Download my edits" }).click();
  const recoveryFile = await downloaded;
  const copy = JSON.parse(await readFile(await recoveryFile.path(), "utf8"));
  assert.equal(copy.content.products[0].name, "Alpha second");
  second.once("dialog", (dialog) => dialog.accept());
  await second.getByRole("button", { name: "Reload saved draft" }).click();
  await second.waitForFunction(() => document.querySelector('input[name="name"]')?.value === "Alpha first");
  await name(first).fill("Alpha updated");
  await saved(first);
  await select(second, "Beta");
  await name(second).fill("Beta updated");
  await recovery(second).waitFor();
  await second.getByRole("button", { name: "Combine with saved draft" }).click();
  await second.waitForFunction(() => document.querySelector("#global-save-status")?.getAttribute("data-save-pill") === "saved");
  assert.equal(await name(second).inputValue(), "Beta updated");

  await second.route("**/api/draft", (route) => route.request().method() === "POST" ? route.abort() : route.continue());
  await name(second).fill("Beta during outage");
  await recovery(second).waitFor();
  await second.evaluate(() => { location.hash = "#services"; });
  await second.waitForFunction(() => location.hash === "#products");
  assert.equal(await name(second).inputValue(), "Beta during outage");
  await second.unroute("**/api/draft");
  await second.getByRole("button", { name: "Retry save" }).click();
  await saved(second);
  // The server saves successfully, but the response never reaches the tab.
  await second.route("**/api/draft", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    await route.fetch();
    await route.abort();
  });
  await name(second).fill("Beta response lost");
  await recovery(second).waitFor();
  await second.unroute("**/api/draft");
  await second.getByRole("button", { name: "Retry save" }).click();
  await second.getByRole("button", { name: "Combine with saved draft" }).waitFor();
  await second.getByRole("button", { name: "Combine with saved draft" }).click();
  await saved(second);
  await studio.close();
  studio = await startStudio({ root, state });
  const reopened = await browser.newContext();
  const page = await reopened.newPage();
  await page.goto(studio.loginUrl);
  await page.goto(studio.origin + "/#products");
  await page.waitForFunction(() => document.querySelector('input[name="name"]')?.value === "Alpha updated");
  await select(page, "Beta", "Beta response lost");
  assert.equal(await name(page).inputValue(), "Beta response lost");
  await page.evaluate(() => { location.hash = "#drafts"; });
  await page.getByLabel("Private recovery file").setInputFiles(await recoveryFile.path());
  await page.getByRole("button", { name: "Restore recovery file" }).click();
  await page.locator("dialog[open] input").fill("RESTORE DRAFT");
  await page.locator('dialog[open] button[type="submit"]').click();
  await page.waitForFunction(() => document.querySelector("#notice")?.textContent.includes("Private recovery file restored"));
  const restored = await page.evaluate(() => fetch("/api/draft").then((response) => response.json()));
  assert.equal(restored.content.products[0].name, "Alpha second");
  assert.equal(restored.content.products[1].name, "Beta");
  assert.deepEqual(JSON.parse(await readFile(path.join(root, contentPath), "utf8")), base);
  console.log("Studio concurrency browser checks passed — same-record conflict and download, different-record merge, failed autosave and navigation guard, retry, restart and approved-content isolation.");
} finally {
  await browser?.close();
  await studio?.close();
  await rm(dir, { recursive: true, force: true, maxRetries: 3 });
}
