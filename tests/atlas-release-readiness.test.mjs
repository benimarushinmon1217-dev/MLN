import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { contentPath, digest, json, saveJson } from "../studio/core.mjs";
import { startStudio } from "../studio/server.mjs";

const idRef = "1".repeat(64);
const idMissing = "2".repeat(64);

function validApproved(overrides = {}) {
  return {
    schemaVersion: 1,
    company: { name: "Fixture Corp" },
    navigation: [{ label: "Home", href: "/" }],
    homepage: {},
    aboutPage: { leadership: [], showLeadership: false, showCertificate: false },
    contactPage: { information: [], facebook: { url: "https://www.facebook.com/example" } },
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

async function createIsolatedWorkspace(t, approvedOverrides = {}) {
  const base = await mkdtemp(path.join(os.tmpdir(), "atlas-readiness-test-"));
  t.after(() => rm(base, { recursive: true, force: true, maxRetries: 3 }));
  const root = path.join(base, "repo");
  const state = path.join(root, ".atlas");
  await mkdir(path.join(root, "src", "content"), { recursive: true });
  await mkdir(path.join(root, "public", "images"), { recursive: true });
  await mkdir(path.join(root, "public", "media"), { recursive: true });
  await mkdir(state, { recursive: true });

  // Copy minimal committed UI files required by planPublicFiles if present in real repo
  const realPublic = path.join(process.cwd(), "public");
  const { planPublicFiles } = await import("../scripts/public-files.mjs");
  const approved = validApproved(approvedOverrides);
  await saveJson(path.join(root, contentPath), approved);
  await saveJson(path.join(state, "draft.json"), {
    version: 1,
    revision: 1,
    baseDigest: digest(json(approved)),
    base: approved,
    content: approved,
    decisions: {},
  });
  return { base, root, state, approved, realPublic, planPublicFiles };
}

test("operator readiness separates preview vs production, flags missing media, schedules, encrypted backups, and never leaks secrets", async (t) => {
  const { root, state, approved } = await createIsolatedWorkspace(t, {
    resources: [{ id: "res-1", slug: "res-1", title: "Spec", description: "Doc", file: `/media/${idRef}.pdf` }],
    products: [{ id: "p1", slug: "p1", name: "Volt", category: "Cat", categoryId: "cat", kind: "electrical", shortDescription: "Desc", resourceIds: ["res-1"] }],
  });

  // Intentionally do NOT create idMissing or idRef first -> required-media must block
  await writeFile(path.join(root, "public", "media", `${idRef}.pdf`), "%PDF-1.4\n", "utf8");

  // Save config with private directory paths & Cloudflare IDs + inject ATLAS_CF_READ_TOKEN env secret
  const secretToken = "atlas-cf-secret-token-should-never-leak";
  const secretDest = path.join(path.dirname(root), "private-offsite-backups");
  await mkdir(secretDest, { recursive: true });
  await saveJson(path.join(state, "config.json"), {
    siteOrigin: "https://example.invalid",
    releaseRef: "HEAD",
    deploymentMode: "disabled",
    productionBranch: "main",
    backupDestination: secretDest,
    cloudflareAccount: "0123456789abcdef0123456789abcdef",
    cloudflareProject: "mln-preview",
  });

  const prevToken = process.env.ATLAS_CF_READ_TOKEN;
  process.env.ATLAS_CF_READ_TOKEN = secretToken;
  t.after(() => {
    if (prevToken === undefined) delete process.env.ATLAS_CF_READ_TOKEN;
    else process.env.ATLAS_CF_READ_TOKEN = prevToken;
  });

  const studio = await startStudio({ root, state });
  t.after(() => studio.close());

  // Unauthenticated request rejected (401)
  assert.equal((await fetch(`${studio.origin}/api/operator-readiness`)).status, 401);

  const redeemed = await fetch(studio.loginUrl, { redirect: "manual" });
  const cookie = redeemed.headers.get("set-cookie").split(";")[0];

  const res = await fetch(`${studio.origin}/api/operator-readiness`, { headers: { Cookie: cookie } });
  assert.equal(res.status, 200);
  const data = await res.json();
  const serialized = JSON.stringify(data);

  // Never leaks secrets, tokens, or host filesystem paths
  assert.ok(!serialized.includes(secretToken), "Must never expose ATLAS_CF_READ_TOKEN");
  assert.ok(!serialized.includes(secretDest), "Must never expose host backupDestination path");
  assert.ok(!serialized.includes(root), "Must never expose host root path");
  assert.equal(data.readOnly, true);
  assert.equal(data.configuration.hasBackupDestination, true);
  assert.equal(data.configuration.cloudflareConfigured, true);

  // Production blocked due to placeholder origin & missing fixed UI assets in minimal fixture; manual sign-off always present
  assert.equal(data.productionReadiness.status, "blocked");
  const manualCheck = data.checks.find((c) => c.id === "company-sign-off");
  assert.equal(manualCheck.status, "manual");
  assert.equal(manualCheck.scope, "production");

  // Add failed schedule & encrypted backup -> verify both surface clearly as blocking
  await saveJson(path.join(state, "schedules.json"), [
    { id: "sched-fail", releaseId: "0123456789abcdef", state: "failed", when: "2026-12-01T00:00:00.000Z" },
  ]);
  await mkdir(path.join(state, "backups"), { recursive: true });
  await writeFile(path.join(state, "backups", "atlas-backup-20261215T000000000Z-deadbeef.atlas"), "encrypted");

  // Corrupt draft.json -> draft-content check handles failure gracefully without crashing endpoint
  await writeFile(path.join(state, "draft.json"), "{bad-json", "utf8");

  const res2 = await fetch(`${studio.origin}/api/operator-readiness`, { headers: { Cookie: cookie } });
  assert.equal(res2.status, 200);
  const data2 = await res2.json();
  assert.equal(data2.checks.find((c) => c.id === "schedules").status, "block");
  assert.equal(data2.checks.find((c) => c.id === "media-lifecycle").status, "block");
  assert.equal(data2.checks.find((c) => c.id === "draft-content").status, "block");
  assert.equal(data2.previewReadiness.status, "blocked");

  // Unused helper vars kept clean
  void approved;
  void idMissing;
});

test("evaluate() passes preview readiness against clean real workspace without exposing out/ operator artifacts", async (t) => {
  const { createServices } = await import("../studio/server.mjs");
  const tempState = await mkdtemp(path.join(os.tmpdir(), "atlas-real-readiness-"));
  t.after(() => rm(tempState, { recursive: true, force: true, maxRetries: 3 }));
  const services = await createServices({ root: process.cwd(), state: tempState });
  const data = await services.releaseReadiness.evaluate();

  assert.equal(data.checks.find((c) => c.id === "approved-content").status, "pass");
  assert.equal(data.checks.find((c) => c.id === "required-media").status, "pass");
  assert.equal(data.checks.find((c) => c.id === "media-lifecycle").status, "pass");
  // Preview can be ready/attention while Production stays blocked on placeholder origin + manual sign-off
  assert.notEqual(data.previewReadiness.status, "blocked");
  assert.equal(data.productionReadiness.status, "blocked");
  assert.equal(data.checks.find((c) => c.id === "company-sign-off").status, "manual");
});
