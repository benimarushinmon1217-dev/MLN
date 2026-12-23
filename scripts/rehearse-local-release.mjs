import assert from "node:assert/strict";
import { readFile, realpath, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { chromium } from "playwright-core";
import { createProductionBridge, RELEASE_STATES } from "../studio/production-bridge.mjs";
import { assertContent, assertExport } from "../studio/health.mjs";
import { publishedProducts, publishedServices, publishedBulletins } from "../src/lib/publication-policy.mjs";
import { planPublicFiles, exportFiles } from "./public-files.mjs";
import { optimizeImageBuffer } from "./optimize-export-images.mjs";
import { serveStatic } from "./serve-static.mjs";

const root = await realpath(fileURLToPath(new URL("../", import.meta.url)));
const origin = "https://mln-evidence.com"; // Existing release-test fixture, never contacted.
const canary = "MLN_PRIVATE_REHEARSAL_CANARY_6a2e0fbd";
const [stateArg, verifyId] = process.argv.slice(2);
assert.ok(stateArg && path.isAbsolute(stateArg), "Supply an absolute, separate state directory.");
const state = path.join(await realpath(path.dirname(stateArg)), path.basename(stateArg));
const inside = (parent, child) => {
  const rel = path.relative(parent, child);
  return rel === "" || (!rel.startsWith(".." + path.sep) && rel !== ".." && !path.isAbsolute(rel));
};
assert.ok(!inside(root, state) && !inside(state, root), "State must be separate from the checkout.");
const approved = JSON.parse(await readFile(path.join(root, "src/content/approved.json"), "utf8"));
const bridge = createProductionBridge({
  root, state,
  drafts: { approved: async () => approved },
  config: { read: async () => ({ siteOrigin: origin }) },
});

if (verifyId) {
  assert.equal(await realpath(state), state);
  const result = await bridge.verifyCandidate(verifyId);
  assert.ok(result.valid, result.issues.join("\n"));
  console.log(JSON.stringify({ candidateId: verifyId, valid: true, artifactDigest: result.manifest.artifactDigest }));
} else {
  await mkdir(state, { mode: 0o700 }); // Refuse to overwrite existing state.
  await writeFile(path.join(state, "fixture-private-draft.json"), JSON.stringify({ draft: canary }), { flag: "wx" });
  assertContent(approved);
  const out = path.join(root, "out");
  const health = await assertExport(out, { content: approved, origin, sentinels: [canary], hash: true });
  const env = { MLN_BUILD_MODE: "release", NEXT_PUBLIC_SITE_URL: origin };
  const plan = planPublicFiles(root, env);
  const files = exportFiles(out);
  for (const name of plan.exclude) assert.ok(!files.has(name), "Excluded source asset leaked: " + name);
  const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
  let optimized = 0;
  for (const name of plan.publish) {
    const source = await readFile(path.join(root, "public", name));
    const actual = await readFile(path.join(out, name));
    if (hash(source) === hash(actual)) continue;
    const ext = path.extname(name).toLowerCase();
    assert.ok(/^(images|social)\//.test(name) && [".png", ".webp", ".jpg", ".jpeg"].includes(ext), "Modified asset: " + name);
    const expected = await optimizeImageBuffer(source, ext);
    assert.ok(expected.length < source.length && hash(expected) === hash(actual), "Unexpected image transformation: " + name);
    optimized++;
  }

  const site = await serveStatic();
  let browser;
  let contentPages = 0;
  try {
    browser = await chromium.launch({ channel: process.env.MLN_BROWSER_CHANNEL || "chrome" });
    const page = await browser.newPage();
    const external = [];
    await page.route("**/*", (route) => {
      const url = route.request().url();
      if (!url.startsWith(site.origin + "/") && !url.startsWith("data:") && !url.startsWith("blob:")) {
        external.push(url);
        return route.abort();
      }
      return route.continue();
    });
    const products = publishedProducts(approved.products);
    const bulletins = publishedBulletins(approved.bulletins);
    const services = publishedServices(approved.services);
    for (const item of products) {
      const response = await page.goto(site.origin + "/products/" + item.slug + "/");
      assert.equal(response.status(), 200);
      assert.equal((await page.locator(".product-detail-hero__description").innerText()).trim(), item.shortDescription.trim());
      contentPages++;
    }
    for (const item of bulletins) {
      const response = await page.goto(site.origin + "/bulletin/" + item.slug + "/");
      assert.equal(response.status(), 200);
      assert.ok((await page.locator("main").innerText()).includes(item.shortDescription), "Bulletin summary differs.");
      contentPages++;
    }
    const response = await page.goto(site.origin + "/services/");
    assert.equal(response.status(), 200);
    const rows = await page.locator(".services-offering-row").all();
    assert.equal(rows.length, services.length);
    const names = await page.locator(".services-offering-row h3").allTextContents();
    const summaries = await page.locator(".services-offering-row__description").allTextContents();
    for (const item of services) {
      assert.ok(names.some((name) => name.toLowerCase() === item.name.toLowerCase()), "Missing service: " + item.id);
      assert.ok(summaries.includes(item.shortDescription), "Service summary differs: " + item.id);
    }

    assert.deepEqual(external, []);
  } finally {
    await browser?.close();
    await site.close();
  }

  const candidate = await bridge.prepareCandidate({ mode: "release", sourceExportDir: out });
  const verified = await bridge.verifyCandidate(candidate.candidateId);
  assert.ok(verified.valid, verified.issues.join("\n"));
  const first = await bridge.simulateDeploy({ candidateId: candidate.candidateId, confirmation: "SIMULATE DEPLOY" });
  const second = await bridge.simulateDeploy({ candidateId: candidate.candidateId, confirmation: "SIMULATE DEPLOY" });
  assert.equal(first.finalState, RELEASE_STATES.DEPLOYED);
  assert.equal(second.finalState, RELEASE_STATES.DEPLOYED);
  const rollback = await bridge.simulateRollback({ targetDeploymentId: first.deploymentId, confirmation: "SIMULATE ROLLBACK" });
  assert.equal(rollback.finalState, RELEASE_STATES.ROLLED_BACK);
  assert.equal(rollback.deploymentId, first.deploymentId);
  assert.equal(rollback.externalCallsMade, 0);
  const result = {
    candidateId: candidate.candidateId, artifactDigest: candidate.artifactDigest,
    approvedContentDigest: candidate.approvedContentDigest, sourceIdentity: candidate.sourceIdentity,
    origin, files: health.count, bytes: health.bytes, checkedAssets: plan.publish.size,
    optimizedAssets: optimized, contentPages, services: publishedServices(approved.services).length,
    attestationVerified: verified.attestation.verified, simulatedDeployments: 2,
    simulatedRollback: rollback.finalState, externalCallsMade: 0,
  };
  await writeFile(path.join(state, "rehearsal-results.json"), JSON.stringify(result, null, 2) + "\n", { flag: "wx" });
  console.log(JSON.stringify(result));
}
