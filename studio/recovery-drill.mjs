import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { access, mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright-core";
import sharp from "sharp";
import { createBackupService } from "./backup.mjs";
import { buildEnv, git, npm, readJson } from "./core.mjs";
import { createDraftStore } from "./drafts.mjs";
import { validateContent } from "../src/content/schema.mjs";
import { createMediaLibrary } from "./media.mjs";

const project = fileURLToPath(new URL("../", import.meta.url));
const localOrigin = "https://example.invalid";
const releaseOrigin = "https://atlas-recovery.invalidfixture.com";
const stateName = ".atlas";

function relativeImport(root, file) {
  return import(pathToFileURL(path.join(root, file)));
}

async function outcome(page, origin, operation) {
  const start = await page.request.post(`${origin}/api/jobs`, {
    headers: { Origin: origin },
    data: { operation, args: {} },
  });
  assert.equal(start.status(), 202, await start.text());
  const { id } = await start.json();
  const deadline = Date.now() + 440_000;
  while (Date.now() < deadline) {
    const response = await page.request.get(`${origin}/api/jobs`);
    assert.equal(response.status(), 200, await response.text());
    const job = (await response.json()).outcomes.find((entry) => entry.id === id);
    if (job) {
      assert.equal(job.state, "succeeded", job.error ?? `${operation} did not succeed.`);
      return job.result;
    }
    await delay(400);
  }
  throw new Error(`The ${operation} check timed out.`);
}

async function browserExecutable(explicit) {
  if (explicit) {
    if (!path.isAbsolute(explicit)) throw new Error("Choose an absolute Chromium executable path.");
    await access(explicit);
    return explicit;
  }
  if (process.platform !== "win32") return undefined;
  const locations = [process.env["ProgramFiles(x86)"], process.env.ProgramFiles, process.env.LOCALAPPDATA].filter(Boolean);
  for (const base of locations) {
    for (const candidate of ["Microsoft/Edge/Application/msedge.exe", "Google/Chrome/Application/chrome.exe"]) {
      const absolute = path.join(base, candidate);
      try { await access(absolute); return absolute; } catch {}
    }
  }
  throw new Error("Install Edge or provide the path to a Chromium executable.");
}

async function drill(workspaceBase, browserPath, commandOutput) {
  if (!path.isAbsolute(workspaceBase)) throw new Error("Provide an absolute scratch directory outside the current checkout.");
  const base = await realpath(workspaceBase);
  const relation = path.relative(project, base);
  if (!relation || (!relation.startsWith("..") && !path.isAbsolute(relation))) {
    throw new Error("Choose a scratch directory outside the current checkout.");
  }
  const sandbox = await mkdtemp(path.join(base, "atl-"));
  const fixtureState = path.join(sandbox, "private");
  const independent = path.join(sandbox, "archive");
  const handover = path.join(sandbox, "reader");
  const recovered = path.join(sandbox, "repo");
  const passphrase = randomBytes(32).toString("base64url");
  const marker = `Atlas recovery drill ${randomBytes(8).toString("hex")}`;
  const results = { completedAt: null, sourceRevision: null, recovered: {}, phases: {} };
  let stage = "fixture";
  let studio;
  let browser;
  try {
    await mkdir(fixtureState);
    await mkdir(independent);
    const drafts = createDraftStore({ root: project, state: fixtureState });
    const media = createMediaLibrary({ root: project, state: fixtureState });
    const approved = await drafts.approved();
    assert.deepEqual(validateContent(approved), []);
    const sourceDraft = await drafts.get();
    const product = sourceDraft.content.products.find((item) => !item.isPlaceholder && item.showInListings !== false);
    assert.ok(product, "An approved product is required for the disposable edit.");
    const approvedAsset = product.image?.src;
    const approvedAssetBytes = await readFile(path.join(project, "public", approvedAsset.slice(1)));
    const privateImage = await sharp({ create: { width: 128, height: 96, channels: 3, background: "#13739b" } }).png().toBuffer();
    const uploaded = await media.upload({ name: "recovery-fixture.png", mime: "image/png", data: privateImage.toString("base64"),
      alt: "Synthetic recovery test artwork", category: "Recovery exercise" });
    product.image = { src: uploaded.src, alt: uploaded.alt };
    product.shortDescription = marker;
    sourceDraft.decisions[`products/${product.id}`] = "draft";
    const snapshot = await drafts.save(sourceDraft);
    assert.equal(snapshot.revision, 1);
    const packages = createBackupService({ root: project, state: fixtureState });
    stage = "archive creation";
    let start = performance.now();
    const [handoverArchive, privateArchive] = [
      await packages.create({ kind: "handover", destination: independent }),
      await packages.create({ password: passphrase, destination: independent }),
    ];
    assert.equal(handoverArchive.copied, true);
    assert.equal(privateArchive.copied, true);
    results.phases.archiveCreationMs = Math.round(performance.now() - start);
    results.recovered.sourceFiles = handoverArchive.entries;
    results.recovered.privateFiles = privateArchive.privateEntries;
    results.recovered.gitRepositories = privateArchive.gitRepositories;
    results.recovered.encryptedBytes = privateArchive.bytes;
    results.sourceRevision = privateArchive.revision;

    const recoveryStart = performance.now();
    stage = "offline reader and workspace";
    const independentReader = createBackupService({ root: project, state: fixtureState, archiveDirectory: independent });
    await independentReader.restore({ name: handoverArchive.name, destination: handover, confirmation: "RESTORE" });
    await assert.rejects(access(path.join(handover, "node_modules")));
    const { createBackupService: openRecovery } = await relativeImport(handover, "studio/backup.mjs");
    const rescue = openRecovery({ root: handover, archiveDirectory: independent });
    assert.equal((await rescue.verify({ name: privateArchive.name, password: passphrase })).revision, privateArchive.revision);
    const restored = await rescue.restore({ name: privateArchive.name, password: passphrase, destination: recovered, confirmation: "RESTORE" });
    assert.equal(restored.revision, privateArchive.revision);
    assert.equal((await git(recovered, ["rev-parse", "HEAD"])).stdout.trim(), privateArchive.revision);
    await assert.rejects(access(path.join(recovered, "node_modules")));
    await assert.rejects(access(path.join(recovered, ".env.local")));
    await assert.rejects(access(path.join(recovered, ".npmrc")));
    assert.deepEqual(await readFile(path.join(recovered, "public", approvedAsset.slice(1))), approvedAssetBytes);
    const restoredOriginal = path.join(recovered, stateName, "media", "objects", uploaded.id, "original.png");
    assert.deepEqual(await readFile(restoredOriginal), privateImage);
    const restoredDraft = await readJson(path.join(recovered, stateName, "draft.json"));
    assert.equal(restoredDraft.content.products.find(({ id }) => id === product.id).shortDescription, marker);
    results.phases.verifiedRestorationMs = Math.round(performance.now() - recoveryStart);
    stage = "pinned dependency installation";
    commandOutput("Verified clean restoration. Installing pinned dependencies from the local npm cache.\n");
    start = performance.now();
    const env = buildEnv(localOrigin);
    await npm(recovered, ["ci", "--offline", "--no-audit", "--no-fund"],
      { env, timeout: 360_000, onLog: commandOutput });
    results.phases.dependencyInstallationMs = Math.round(performance.now() - start);

    stage = "recovered Studio and private preview";
    commandOutput("Launching Studio from the restored workspace and verifying edit, validation, and preview.\n");
    start = performance.now();
    const { startStudio } = await relativeImport(recovered, "studio/server.mjs");
    studio = await startStudio({ root: recovered, state: path.join(recovered, stateName) });
    const executablePath = await browserExecutable(browserPath);
    browser = await chromium.launch({ ...(executablePath ? { executablePath } : {}), headless: true });
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" });
    const page = await context.newPage();
    const ui = await page.goto(studio.loginUrl, { waitUntil: "domcontentloaded" });
    assert.equal(ui.status(), 200, "Content Studio document did not launch from the clean workspace.");
    assert.match(await page.title(), /Content Studio/iu);
    const currentResponse = await page.request.get(`${studio.origin}/api/draft`);
    assert.equal(currentResponse.status(), 200, await currentResponse.text());
    const current = await currentResponse.json();
    const editing = current.content.products.find(({ id }) => id === product.id);
    assert.equal(editing.shortDescription, marker);
    editing.shortDescription = marker + " saved after restoration";
    const saved = await page.request.post(`${studio.origin}/api/draft`, {
      headers: { Origin: studio.origin },
      data: { revision: current.revision, content: current.content, decisions: current.decisions },
    });
    assert.equal(saved.status(), 200, await saved.text());
    assert.equal((await saved.json()).revision, 2);
    const privateMedia = await page.request.get(`${studio.origin}/api/media-file?id=${uploaded.id}`);
    assert.equal(privateMedia.status(), 200);
    assert.equal(privateMedia.headers()["content-type"], "image/webp");
    const validation = await outcome(page, studio.origin, "validate");
    assert.equal(validation.managedFiles, Object.keys(uploaded.variants).length);
    const preview = await outcome(page, studio.origin, "draft-preview");
    assert.equal(preview.revision, 2);
    const previewPath = `/products/${product.slug}/`;
    const link = await page.request.get(`${studio.origin}/api/preview?path=${encodeURIComponent(previewPath)}`);
    assert.equal(link.status(), 200, await link.text());
    const { url } = await link.json();
    assert.equal((await fetch(new URL(previewPath, url))).status, 401);
    const privatePage = await context.newPage();
    const displayed = await privatePage.goto(url, { waitUntil: "domcontentloaded" });
    assert.equal(displayed.status(), 200);
    assert.match(displayed.headers()["x-robots-tag"], /noindex/u);
    assert.ok((await privatePage.locator("body").innerText()).includes(editing.shortDescription),
      "The actual public product template did not display the recovered draft edit.");
    assert.equal((await privatePage.request.get(new URL(uploaded.src, url).href)).status(), 200);
    await browser.close();
    browser = undefined;
    await studio.close();
    studio = undefined;
    results.phases.studioEditValidationPreviewMs = Math.round(performance.now() - start);
    results.recovered.draftRevision = 2;
    results.recovered.privatePreviewStatus = displayed.status();

    stage = "independent public export";
    commandOutput("Building the independent release without workstation credentials.\n");
    start = performance.now();
    await npm(recovered, ["run", "build:release"], { env: buildEnv(releaseOrigin), timeout: 360_000, onLog: commandOutput });
    const { assertExport } = await relativeImport(recovered, "studio/health.mjs");
    const output = await assertExport(path.join(recovered, "out"), {
      content: approved,
      origin: releaseOrigin,
      sentinels: [marker, uploaded.id],
    });
    assert.ok(output.routes >= 6);
    results.recovered.staticRoutes = output.routes;
    results.recovered.staticFiles = output.count;
    results.phases.independentProductionExportMs = Math.round(performance.now() - start);
    results.totalRecoveryMs = Math.round(performance.now() - recoveryStart);
    results.completedAt = new Date().toISOString();
    return results;
  } catch (error) {
    throw new Error(`Recovery drill failed during ${stage}. ${error.message}`, { cause: error });
  } finally {
    await browser?.close();
    await studio?.close();
    if (process.env.ATLAS_RECOVERY_KEEP_WORKSPACE !== "1" && path.dirname(sandbox) === base &&
        path.basename(sandbox).startsWith("atl-") && await realpath(sandbox) === sandbox) {
      await rm(sandbox, { recursive: true, maxRetries: 3, retryDelay: 100 });
    }
  }
}

try {
  const [workspace, record, chromiumPath] = process.argv.slice(2);
  if (!workspace || !record || !path.isAbsolute(record) || path.extname(record) !== ".json" ||
      path.relative(await realpath(workspace), await realpath(path.dirname(record)))) {
    throw new Error("Usage: node studio/recovery-drill.mjs <scratch-directory> <evidence.json-in-that-directory> [chromium-executable]");
  }
  const evidence = await drill(workspace, chromiumPath, (output) => process.stdout.write(output));
  await writeFile(record, JSON.stringify(evidence, null, 2) + "\n", { flag: "wx" });
  console.log(JSON.stringify(evidence, null, 2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
