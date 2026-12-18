import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { generateKeyPairSync, sign } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, symlink, unlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { canonicalJson, canonicalManifestPayload, verifyAttestation } from "../studio/attestation.mjs";
import { createBackupService } from "../studio/backup.mjs";
import { createConfig } from "../studio/config.mjs";
import { cleanLog, contentPath, regularFile, saveJson } from "../studio/core.mjs";
import { createDraftStore } from "../studio/drafts.mjs";
import { createProductionBridge } from "../studio/production-bridge.mjs";
import { readArchive } from "../studio/recovery-archive.mjs";

function validApproved() {
  return {
    schemaVersion: 1,
    company: {
      statusLabel: "Corporate Fixture",
      title: "MLN Attestation Fixture",
      description: "Fixture corporate description.",
      detail: "Extended fixture detail.",
    },
    navigation: [{ label: "Home", href: "/" }],
    homepage: {
      hero: {
        eyebrow: "Hero",
        title: "Modern Life Network",
        titleAccent: "Fixture",
        description: "Hero summary.",
        tagline: "Tagline",
        note: "Note",
        actions: [{ label: "Explore", href: "/products/" }, { label: "Contact", href: "/contact/" }],
      },
      audiences: { eyebrow: "Audiences", title: "Audiences", description: "Summary", paths: [] },
      products: { eyebrow: "Products", title: "Products", description: "Summary", viewAll: { label: "View", href: "/products/" } },
      services: { eyebrow: "Services", title: "Services", description: "Summary", viewAll: { label: "View", href: "/services/" } },
      bulletin: { eyebrow: "Bulletin", title: "Bulletin", description: "Summary", viewAll: { label: "View", href: "/bulletin/" } },
      finalCta: { eyebrow: "Contact", title: "Contact", description: "Reach out.", actions: [{ label: "Contact", href: "/contact/" }, { label: "About", href: "/about/" }] },
      featuredProductIds: [],
      featuredServiceIds: [],
      featuredBulletinIds: [],
    },
    aboutPage: {
      hero: { eyebrow: "About", title: "About", description: "Intro" },
      overview: { label: "Overview", title: "Overview", description: "Summary" },
      purpose: "Purpose.",
      mission: "Mission.",
      vision: "Vision.",
      tagline: "Tagline",
      values: [{ title: "Quality", description: "Verified." }],
      leadership: [],
      registration: [],
      certificate: { src: "/images/fixture.webp", alt: "Certificate" },
      cta: { eyebrow: "Explore", title: "Products", description: "Browse", action: { label: "Products", href: "/products/" } },
      showLeadership: false,
      showRegistration: false,
      showCertificate: false,
    },
    contactPage: {
      hero: { eyebrow: "Contact", title: "Contact", description: "Contact desc" },
      information: { label: "Info", title: "Office", description: "Office summary", unavailableValue: "Pending", fields: [] },
      facebook: { label: "Facebook", title: "Facebook", description: "Updates", url: "https://www.facebook.com/example" },
    },
    productsPage: {
      hero: { eyebrow: "Products", title: "Products", description: "Catalog" },
      notice: "Notice.",
      cta: { eyebrow: "Inquiry", title: "Contact", description: "Ask", action: { label: "Contact", href: "/contact/" } },
    },
    servicesPage: {
      hero: { eyebrow: "Services", title: "Services", description: "Services" },
      notice: "Notice.",
      cta: { eyebrow: "Support", title: "Contact", description: "Support", action: { label: "Contact", href: "/contact/" } },
    },
    bulletinPage: { eyebrow: "News", title: "Bulletin", description: "News", notice: "Notice" },
    settings: { siteName: "MLN Fixture", defaultDescription: "Fixture site", indexable: false },
    products: [],
    services: [],
    bulletins: [],
    resources: [],
  };
}

async function createMinimalExport(dir) {
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, "index.html"), "<!doctype html><head><meta charset='utf-8'></head><body><main>Home</main></body>", "utf8");
  for (const sub of ["about", "bulletin", "contact", "products", "products/compare", "products/finder", "products/shortlist", "resources", "search", "services"]) {
    const subDir = path.join(dir, ...sub.split("/"));
    await mkdir(subDir, { recursive: true });
    await writeFile(path.join(subDir, "index.html"), `<!doctype html><head><meta charset='utf-8'></head><body><main>${sub}</main></body>`, "utf8");
  }
  await mkdir(path.join(dir, "images"), { recursive: true });
  await writeFile(path.join(dir, "images", "fixture.webp"), Buffer.from("RIFFfixtureWEBP"));
  await writeFile(path.join(dir, "404.html"), "<!doctype html><body>Not Found</body>", "utf8");
  await writeFile(path.join(dir, "_headers"), "/*\n  X-Content-Type-Options: nosniff\n", "utf8");
  await writeFile(path.join(dir, "robots.txt"), "User-agent: *\nDisallow: /\n", "utf8");
  await writeFile(path.join(dir, "sitemap.xml"), '<?xml version="1.0" encoding="UTF-8"?><urlset></urlset>', "utf8");
}

async function createFixture(t) {
  const base = await mkdtemp(path.join(os.tmpdir(), "mln-aegis-attest-"));
  t.after(() => rm(base, { recursive: true, force: true, maxRetries: 3 }));
  const root = path.join(base, "repo");
  const state = path.join(root, ".atlas");
  const outDir = path.join(root, "out");
  await mkdir(path.join(root, "src", "content"), { recursive: true });
  await mkdir(path.join(root, "public", "images"), { recursive: true });
  await mkdir(path.join(root, "public", "media"), { recursive: true });
  await mkdir(state, { recursive: true });

  const approved = validApproved();
  await saveJson(path.join(root, contentPath), approved);
  await createMinimalExport(outDir);

  const config = createConfig({ root, state });
  const drafts = createDraftStore({ root, state });
  const backup = createBackupService({ root, state });
  const bridge = createProductionBridge({ root, state, drafts, config });
  return { base, root, state, outDir, approved, drafts, config, backup, bridge };
}

test("AEGIS SEC-01: prepareCandidate signs canonical manifest with Ed25519, isolates private key, and verifies clean candidate", async (t) => {
  const { root, state, bridge, backup } = await createFixture(t);
  const candidate = await bridge.prepareCandidate({ mode: "preview" });
  assert.equal(candidate.attestation.present, true);
  assert.equal(candidate.attestation.verified, true);
  assert.equal(candidate.attestation.status, "verified");
  assert.equal(candidate.attestation.algorithm, "ed25519");
  assert.equal(candidate.attestation.scope, "workstation-local");

  const privKeyPath = path.join(state, "production", "keys", "workstation-ed25519.key.pem");
  const privKeyPem = await readFile(privKeyPath, "utf8");
  assert.match(privKeyPem, /BEGIN PRIVATE KEY/);
  assert.ok(!JSON.stringify(candidate).includes("BEGIN PRIVATE KEY"));
  assert.equal(cleanLog(`leaked: ${privKeyPem}`).includes("BEGIN PRIVATE KEY"), false);

  const verification = await bridge.verifyCandidate(candidate.candidateId);
  assert.equal(verification.valid, true);
  assert.equal(verification.tampered, false);
  assert.equal(verification.attestationFailed, false);
  assert.equal(verification.attestation.status, "verified");

  // Backup excludes .atlas/production/keys private key material
  execFileSync("git", ["init", "-q"], { cwd: root });
  execFileSync("git", ["add", "src/content/approved.json"], { cwd: root });
  execFileSync("git", ["-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid", "commit", "-qm", "init"], { cwd: root });
  const backupDest = path.join(path.dirname(root), "backups");
  await mkdir(backupDest, { recursive: true });
  const archive = await backup.create({
    kind: "backup",
    password: "super-secure-passphrase-16",
    destination: backupDest,
  });
  const archiveFile = path.join(backupDest, archive.name);
  const archivedNames = [];
  await readArchive(archiveFile, "backup", "super-secure-passphrase-16", (name) => {
    archivedNames.push(name);
  });
  assert.ok(!archivedNames.some((n) => n.includes("production/keys") || n.endsWith(".pem")));
});

test("AEGIS SEC-01: rejects manifest tamper, signature tamper, cross-candidate replay, wrong key, unsigned, and stale candidates", async (t) => {
  const { root, state, bridge } = await createFixture(t);
  const prodDir = path.join(state, "production");
  const candA = await bridge.prepareCandidate({ mode: "preview" });
  const candDirA = path.join(prodDir, "candidates", candA.candidateId);
  const attPathA = path.join(candDirA, "attestation.json");
  const originalAttRaw = await readFile(attPathA, "utf8");

  // 1. Corrupt signature
  const corruptedAtt = JSON.parse(originalAttRaw);
  corruptedAtt.signature = "A".repeat(86) + "==";
  await saveJson(attPathA, corruptedAtt);
  let res = await bridge.verifyCandidate(candA.candidateId);
  assert.equal(res.valid, false);
  assert.equal(res.tampered, true);
  assert.equal(res.attestationFailed, true);
  assert.equal(res.attestation.status, "invalid");
  await assert.rejects(
    () => bridge.simulateDeploy({ candidateId: candA.candidateId, scenario: "success", confirmation: "SIMULATE DEPLOY" }),
    /failed integrity verification/i,
  );

  // 2. Restore A's signature, then tamper manifest metadata -> fails attestation verification
  await writeFile(attPathA, originalAttRaw, "utf8");
  const manifestPathA = path.join(candDirA, "manifest.json");
  const originalManifestRaw = await readFile(manifestPathA, "utf8");
  const tamperedManifest = JSON.parse(originalManifestRaw);
  tamperedManifest.origin = "https://attacker.invalid";
  await saveJson(manifestPathA, tamperedManifest);
  res = await bridge.verifyCandidate(candA.candidateId);
  assert.equal(res.valid, false);
  assert.equal(res.attestationFailed, true);

  // Restore clean A
  await writeFile(manifestPathA, originalManifestRaw, "utf8");

  // 3. Rogue keypair signature rejected (keyId mismatch)
  const rogue = generateKeyPairSync("ed25519", {
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
    publicKeyEncoding: { type: "spki", format: "pem" },
  });
  const payloadBytes = Buffer.from(canonicalJson(canonicalManifestPayload(JSON.parse(originalManifestRaw))), "utf8");
  const rogueAtt = JSON.parse(originalAttRaw);
  rogueAtt.keyId = "deadbeefdeadbeef";
  rogueAtt.publicKeyFingerprint = "0".repeat(64);
  rogueAtt.signature = sign(null, payloadBytes, rogue.privateKey).toString("base64");
  await saveJson(attPathA, rogueAtt);
  res = await bridge.verifyCandidate(candA.candidateId);
  assert.equal(res.valid, false);
  assert.equal(res.attestationFailed, true);

  // 4. Cross-candidate replay rejected (A's attestation copied onto B)
  await writeFile(attPathA, originalAttRaw, "utf8");
  await new Promise((r) => setTimeout(r, 1050)); // ensure distinct second-granularity candidateId
  const candB = await bridge.prepareCandidate({ mode: "preview" });
  const candDirB = path.join(prodDir, "candidates", candB.candidateId);
  await writeFile(path.join(candDirB, "attestation.json"), originalAttRaw, "utf8");
  res = await bridge.verifyCandidate(candB.candidateId);
  assert.equal(res.valid, false);
  assert.equal(res.attestationFailed, true);

  // 5. Missing attestation is explicitly reported as unsigned, never verified
  await unlink(attPathA);
  res = await bridge.verifyCandidate(candA.candidateId);
  assert.equal(res.attestation.present, false);
  assert.equal(res.attestation.verified, false);
  assert.equal(res.attestation.status, "unsigned");
  assert.equal(res.valid, false);
  assert.equal(res.attestationFailed, true);
  await assert.rejects(
    () => bridge.simulateDeploy({ candidateId: candA.candidateId, scenario: "success", confirmation: "SIMULATE DEPLOY" }),
    /failed integrity verification/i,
  );
  const strictRes = await verifyAttestation({
    prodDir,
    candDir: candDirA,
    manifest: JSON.parse(originalManifestRaw),
    requireAttestation: true,
  });
  assert.equal(strictRes.verified, false);
  assert.ok(strictRes.issues.some((i) => /unsigned/i.test(i)));

  // 6. Stale approved content detection still blocks simulation even with valid signature
  const updated = validApproved();
  updated.company.title = "Modified After Signing";
  await saveJson(path.join(root, contentPath), updated);
  const staleRes = await bridge.verifyCandidate(candB.candidateId);
  assert.equal(staleRes.stale, true);
  assert.equal(staleRes.valid, false);
  await assert.rejects(
    () => bridge.simulateDeploy({ candidateId: candB.candidateId, scenario: "success", confirmation: "SIMULATE DEPLOY" }),
    /stale|integrity/i,
  );
});

test("AEGIS TM-02: fails closed on Windows junctions/symlinks and traversal attempts in candidate & storage paths", async (t) => {
  const { base, state, bridge } = await createFixture(t);
  const cand = await bridge.prepareCandidate({ mode: "preview" });
  const candDir = path.join(state, "production", "candidates", cand.candidateId);
  const artifactDir = path.join(candDir, "artifact");
  const externalDir = path.join(base, "external-target");
  await mkdir(externalDir, { recursive: true });
  await writeFile(path.join(externalDir, "secret.txt"), "external", "utf8");

  // Traversal guard in regularFile
  await assert.rejects(() => regularFile(artifactDir, "../manifest.json"), /Invalid file location/);

  // Replace artifact/images directory with a directory junction pointing outside
  const imagesDir = path.join(artifactDir, "images");
  await rm(imagesDir, { recursive: true, force: true });
  await symlink(externalDir, imagesDir, process.platform === "win32" ? "junction" : "dir");

  const res = await bridge.verifyCandidate(cand.candidateId);
  assert.equal(res.valid, false);
  assert.equal(res.tampered, true);
  assert.ok(res.issues.some((i) => /link|containment|regular/i.test(i)));
});
