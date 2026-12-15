import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  createCloudflarePagesAdapter,
  createCloudflareStaticAssetsAdapter,
  evaluateHostingCompatibility,
} from "../studio/deployment-adapters.mjs";
import { createProductionBridge } from "../studio/production-bridge.mjs";

function makeArtifactDir(base) {
  const dir = path.join(base, "out");
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, "index.html"), "<!doctype html><html></html>");
  writeFileSync(path.join(dir, "404.html"), "<!doctype html><html></html>");
  writeFileSync(path.join(dir, "_headers"), "/*\n  X-Content-Type-Options: nosniff\n");
  return dir;
}

const validSettings = {
  siteOrigin: "https://mln-corporate.com",
  cloudflareAccount: "acc-1234567890",
  cloudflareProject: "mln-corporate-showroom",
  deploymentMode: "cloudflare-pages",
  holdingMode: false,
  productionEnabled: true,
};

const validCandidate = {
  candidateId: "rc-20261215t180000-deadbeef",
  approvedContentDigest: "a".repeat(64),
  artifactDigest: "b".repeat(64),
  stale: false,
  attestation: { algorithm: "Ed25519", keyId: "key-1", signature: "sig-valid" },
};

test("1. Preserves Workers Static Assets adapter and registers Pages adapter identity", () => {
  const workers = createCloudflareStaticAssetsAdapter();
  const pages = createCloudflarePagesAdapter();
  assert.equal(workers.id, "cloudflare-workers-static-assets");
  assert.equal(pages.id, "cloudflare-pages");
  assert.equal(pages.isSimulated, false);
});

test("2. inspectConfig validates HTTPS origin, account, project name, and deploymentMode", () => {
  const pages = createCloudflarePagesAdapter();
  assert.equal(pages.inspectConfig(validSettings).configured, true);
  assert.equal(pages.inspectConfig({ ...validSettings, siteOrigin: "https://example.invalid" }).originValid, false);
  assert.equal(pages.inspectConfig({ ...validSettings, cloudflareProject: "Bad_Project!" }).hasProject, false);
  assert.equal(pages.inspectConfig({ ...validSettings, deploymentMode: "disabled" }).configured, false);
});

test("3. checkCredentials detects env token, enforces length >= 16, and never leaks raw token", () => {
  const shortCreds = createCloudflarePagesAdapter({ env: { ATLAS_CF_API_TOKEN: "short" } }).checkCredentials();
  assert.equal(shortCreds.present, false);

  const secret = "cf-super-secret-token-value-123456";
  const goodCreds = createCloudflarePagesAdapter({ env: { ATLAS_CF_API_TOKEN: secret } }).checkCredentials();
  assert.equal(goodCreds.present, true);
  assert.equal(goodCreds.source, "ATLAS_CF_API_TOKEN");
  assert.ok(!goodCreds.masked.includes(secret));
});

test("4. checkCompatibility targets cloudflare-pages without Workers 206 Range warning", () => {
  const pages = createCloudflarePagesAdapter();
  const health = {
    count: 5,
    bytes: 1024,
    files: [
      { name: "index.html", bytes: 200 },
      { name: "404.html", bytes: 200 },
      { name: "_headers", bytes: 200 },
      { name: "robots.txt", bytes: 100 },
      { name: "sitemap.xml", bytes: 100 },
      { name: "videos/mln-company-promo.mp4", bytes: 224 },
    ],
  };
  const compat = pages.checkCompatibility(health);
  assert.equal(compat.providerTarget, "cloudflare-pages");
  assert.equal(compat.compatible, true);
  assert.equal(compat.warnings.length, 0);

  const workersCompat = evaluateHostingCompatibility(health);
  assert.equal(workersCompat.providerTarget, "cloudflare-workers-static-assets");
  assert.equal(workersCompat.warnings.length, 1);
});

test("5. buildDeployArgs produces non-shell wrangler pages deploy argv array", () => {
  const pages = createCloudflarePagesAdapter();
  const argv = pages.buildDeployArgs({
    artifactDir: "./out",
    projectName: "mln-corporate-showroom",
    branch: "main",
  });
  assert.deepEqual(argv, [
    "wrangler",
    "pages",
    "deploy",
    "./out",
    "--project-name",
    "mln-corporate-showroom",
    "--branch",
    "main",
  ]);
});

test("6. buildDeployArgs rejects unsafe project names, branches, and artifactDir arguments", () => {
  const pages = createCloudflarePagesAdapter();
  assert.throws(() => pages.buildDeployArgs({ artifactDir: "./out", projectName: "mln;rm -rf /" }), /project name/i);
  assert.throws(() => pages.buildDeployArgs({ artifactDir: "./out", projectName: "mln-site", branch: "../evil" }), /branch/i);
  assert.throws(() => pages.buildDeployArgs({ artifactDir: "--evil", projectName: "mln-site" }), /artifact directory/i);
});

test("7. Holding Mode enforces 403 fail-closed lock on deploy, verifyRemote, and executeRollback", async () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), "mln-pages-hold-"));
  try {
    const outDir = makeArtifactDir(tmp);
    const defaultPages = createCloudflarePagesAdapter({ env: { ATLAS_CF_API_TOKEN: "cf-token-value-0123456789" } });
    await assert.rejects(
      () => defaultPages.initiateDeploy({ artifactDir: outDir, candidate: validCandidate, settings: validSettings }),
      (err) => err.status === 403,
    );

    const holdingPages = createCloudflarePagesAdapter({
      env: { ATLAS_CF_API_TOKEN: "cf-token-value-0123456789" },
      exec: async () => ({ exitCode: 0, deploymentId: "dep-1" }),
    });
    await assert.rejects(
      () => holdingPages.initiateDeploy({
        artifactDir: outDir,
        candidate: validCandidate,
        settings: { ...validSettings, holdingMode: true },
      }),
      (err) => err.status === 403,
    );
    await assert.rejects(() => defaultPages.verifyRemote({ settings: validSettings }), (err) => err.status === 403);
    await assert.rejects(() => defaultPages.executeRollback({ settings: validSettings }), (err) => err.status === 403);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("8. Valid mocked deploy invokes exec with non-shell argv and returns VERIFYING_REMOTE", async () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), "mln-pages-ok-"));
  try {
    const outDir = makeArtifactDir(tmp);
    const calls = [];
    const pages = createCloudflarePagesAdapter({
      env: { ATLAS_CF_API_TOKEN: "cf-token-value-0123456789" },
      exec: async (argv, opts) => {
        calls.push({ argv, opts });
        return { exitCode: 0, deploymentId: "pages-dep-123", url: "https://pages-dep-123.mln-corporate-showroom.pages.dev" };
      },
    });
    const res = await pages.initiateDeploy({
      artifactDir: outDir,
      candidate: validCandidate,
      currentApprovedDigest: validCandidate.approvedContentDigest,
      settings: validSettings,
    });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].argv[0], "wrangler");
    assert.equal(calls[0].argv[1], "pages");
    assert.equal(calls[0].argv[2], "deploy");
    assert.equal(res.ok, true);
    assert.equal(res.targetState, "VERIFYING_REMOTE");
    assert.deepEqual(pages.getDeploymentIdentity(res), {
      deploymentId: "pages-dep-123",
      versionId: "pages-dep-123",
      url: "https://pages-dep-123.mln-corporate-showroom.pages.dev",
      simulated: false,
    });
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("9. Artifact directory validation rejects missing files and symlinked out directory", async () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), "mln-pages-art-"));
  try {
    const pages = createCloudflarePagesAdapter({
      env: { ATLAS_CF_API_TOKEN: "cf-token-value-0123456789" },
      exec: async () => ({ exitCode: 0, deploymentId: "dep-1" }),
    });
    const incompleteDir = path.join(tmp, "incomplete");
    mkdirSync(incompleteDir);
    writeFileSync(path.join(incompleteDir, "index.html"), "<html></html>");
    await assert.rejects(
      () => pages.initiateDeploy({ artifactDir: incompleteDir, candidate: validCandidate, settings: validSettings }),
      /missing required file/i,
    );

    const realDir = makeArtifactDir(tmp);
    const linkDir = path.join(tmp, "out-link");
    try {
      symlinkSync(realDir, linkDir, "junction");
      await assert.rejects(
        () => pages.initiateDeploy({ artifactDir: linkDir, candidate: validCandidate, settings: validSettings }),
        /regular directory/i,
      );
    } catch {
      // Symlink creation may require elevated rights on some Windows policies; skip symlink assertion if denied.
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("10. Enforces Ed25519 attestation, non-stale candidate, and matching approvedContentDigest", async () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), "mln-pages-cand-"));
  try {
    const outDir = makeArtifactDir(tmp);
    const pages = createCloudflarePagesAdapter({
      env: { ATLAS_CF_API_TOKEN: "cf-token-value-0123456789" },
      exec: async () => ({ exitCode: 0, deploymentId: "dep-1" }),
    });
    await assert.rejects(
      () => pages.initiateDeploy({
        artifactDir: outDir,
        candidate: { ...validCandidate, stale: true },
        settings: validSettings,
      }),
      /stale/i,
    );
    await assert.rejects(
      () => pages.initiateDeploy({
        artifactDir: outDir,
        candidate: validCandidate,
        currentApprovedDigest: "c".repeat(64),
        settings: validSettings,
      }),
      /approvedContentDigest/i,
    );
    await assert.rejects(
      () => pages.initiateDeploy({
        artifactDir: outDir,
        candidate: { ...validCandidate, attestation: null },
        settings: validSettings,
      }),
      /Ed25519/i,
    );
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("11. Redacts API credentials from CLI error logs and thrown exceptions", async () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), "mln-pages-redact-"));
  const secret = "cf-secret-token-should-never-leak-999";
  try {
    const outDir = makeArtifactDir(tmp);
    const pages = createCloudflarePagesAdapter({
      env: { ATLAS_CF_API_TOKEN: secret },
      exec: async () => ({ exitCode: 1, error: `Auth failed using ${secret}` }),
    });
    const res = await pages.initiateDeploy({
      artifactDir: outDir,
      candidate: validCandidate,
      settings: validSettings,
    });
    assert.equal(res.ok, false);
    assert.ok(!res.message.includes(secret));
    assert.ok(res.message.includes("[REDACTED:ATLAS_CF_API_TOKEN]"));
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("12. Interrupted, uncertain, or malformed responses move to REMOTE_STATE_UNKNOWN with reconciliationRequired", async () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), "mln-pages-unk-"));
  try {
    const outDir = makeArtifactDir(tmp);
    const throwingPages = createCloudflarePagesAdapter({
      env: { ATLAS_CF_API_TOKEN: "cf-token-value-0123456789" },
      exec: async () => {
        throw new Error("ETIMEDOUT during upload");
      },
    });
    const threw = await throwingPages.initiateDeploy({
      artifactDir: outDir,
      candidate: validCandidate,
      settings: validSettings,
    });
    assert.equal(threw.targetState, "REMOTE_STATE_UNKNOWN");
    assert.equal(threw.reconciliationRequired, true);
    assert.equal(threw.retrySafe, false);

    const malformed = throwingPages.interpretResult("not-an-object");
    assert.equal(malformed.targetState, "REMOTE_STATE_UNKNOWN");
    assert.equal(malformed.failureKind, "malformed_response");
    assert.equal(malformed.reconciliationRequired, true);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("13. Rollback reports rollback_unsupported cleanly under mocked execution", async () => {
  const pages = createCloudflarePagesAdapter({
    env: { ATLAS_CF_API_TOKEN: "cf-token-value-0123456789" },
    exec: async () => ({ exitCode: 0 }),
  });
  const prep = pages.prepareRollback({ targetDeployment: { deploymentId: "pages-dep-1" } });
  assert.equal(prep.supported, false);
  assert.equal(prep.failureKind, "rollback_unsupported");

  const execRes = await pages.executeRollback({ settings: validSettings });
  assert.equal(execRes.ok, false);
  assert.equal(execRes.failureKind, "rollback_unsupported");
  assert.equal(execRes.targetState, "FAILED");
});

test("14. createProductionBridge exposes cloudflare-pages adapter metadata without network calls", async () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), "mln-pages-bridge-"));
  try {
    const root = path.join(tmp, "repo");
    const state = path.join(tmp, "state");
    mkdirSync(path.join(root, "src", "content"), { recursive: true });
    mkdirSync(state, { recursive: true });
    const bridge = createProductionBridge({
      root,
      state,
      adapterTarget: "cloudflare-pages",
      drafts: { get: async () => null, approved: async () => null },
      config: { read: async () => ({ siteOrigin: "https://example.invalid", deploymentMode: "disabled" }) },
      media: { list: async () => [] },
    });
    const status = await bridge.getStatus();
    assert.equal(status.cloudflare.adapterId, "cloudflare-pages");
    assert.equal(status.cloudflare.pages.adapterId, "cloudflare-pages");
    assert.equal(status.cloudflare.wranglerConfigPreview.pages_build_output_dir, "./out");
    assert.equal(status.holdingMode, true);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
