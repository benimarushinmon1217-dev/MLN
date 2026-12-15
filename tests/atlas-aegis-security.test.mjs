import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { validateContent } from "../src/content/schema.mjs";
import { pagesHeaders } from "../scripts/security-headers.mjs";
import { archivePath, readArchive, writeArchive } from "../studio/recovery-archive.mjs";
import { startStudio } from "../studio/server.mjs";
import { createCloudflareStaticAssetsAdapter } from "../studio/deployment-adapters.mjs";

function rawRequest({ port, method = "GET", path: reqPath = "/", headers = {}, body = null }) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: "127.0.0.1", port, method, path: reqPath, headers }, (res) => {
      const chunks = [];
      res.on("data", (c) => chunks.push(c));
      res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString("utf8") }));
    });
    req.on("error", reject);
    if (body) req.write(body);
    req.end();
  });
}

test("AEGIS TM-01: Studio rejects DNS rebinding Host, cross-origin/cross-site CSRF, and enforces single-use grant + security headers", async (t) => {
  const base = await mkdtemp(path.join(os.tmpdir(), "atlas-aegis-srv-"));
  t.after(() => rm(base, { recursive: true, force: true, maxRetries: 3 }));
  const root = path.join(base, "repo");
  const state = path.join(base, "state");
  await mkdir(path.join(root, "src", "content"), { recursive: true });
  await mkdir(state, { recursive: true });

  const studio = await startStudio({ root, state });
  t.after(() => studio.close());
  const port = Number(new URL(studio.origin).port);

  // 1. Non-loopback Host (DNS rebinding attempt) must fail closed with 403
  const rebindRes = await rawRequest({ port, headers: { Host: "evil.example:80" } });
  assert.equal(rebindRes.status, 403);
  assert.equal(rebindRes.headers["x-frame-options"], "DENY");
  assert.equal(rebindRes.headers["x-content-type-options"], "nosniff");
  assert.equal(rebindRes.headers["cache-control"], "no-store");
  assert.equal(rebindRes.headers["referrer-policy"], "no-referrer");

  // 2. Wrong grant fails with 401; valid grant is single-use
  const badGrant = await fetch(`${studio.origin}/open?grant=wrong-token`, { redirect: "manual" });
  assert.equal(badGrant.status, 401);

  const okGrant = await fetch(studio.loginUrl, { redirect: "manual" });
  assert.equal(okGrant.status, 303);
  const setCookie = okGrant.headers.get("set-cookie");
  assert.match(setCookie, /HttpOnly/i);
  assert.match(setCookie, /SameSite=Strict/i);
  const cookie = setCookie.split(";")[0];

  const replayGrant = await fetch(studio.loginUrl, { redirect: "manual" });
  assert.equal(replayGrant.status, 401);

  // 3. Cross-origin POST and Sec-Fetch-Site: cross-site POST rejected with 403
  const crossOrigin = await fetch(`${studio.origin}/api/config`, {
    method: "POST",
    headers: { Cookie: cookie, Origin: "https://evil.example", "Content-Type": "application/json" },
    body: "{}",
  });
  assert.equal(crossOrigin.status, 403);

  const crossSite = await fetch(`${studio.origin}/api/config`, {
    method: "POST",
    headers: {
      Cookie: cookie,
      Origin: studio.origin,
      "Sec-Fetch-Site": "cross-site",
      "Content-Type": "application/json",
    },
    body: "{}",
  });
  assert.equal(crossSite.status, 403);
});

test("AEGIS TM-02: Backup archive enforces path bounds, AEAD tamper detection, passphrase check, and secret scanning", async (t) => {
  const base = await mkdtemp(path.join(os.tmpdir(), "atlas-aegis-arc-"));
  t.after(() => rm(base, { recursive: true, force: true, maxRetries: 3 }));

  // 1. Unsafe archive paths rejected
  for (const unsafe of ["../escape.txt", "a/../../b", "CON.txt", "dir/NUL", "bad:name.txt", "trail."]) {
    assert.throws(() => archivePath(unsafe), /Archive path/);
  }

  // 2. Encrypted round-trip, wrong password rejection, and ciphertext tamper rejection
  const srcFile = path.join(base, "sample.json");
  await writeFile(srcFile, '{"ok":true}\n', "utf8");
  const arcFile = path.join(base, "test.atlas");
  await writeArchive(arcFile, [{ name: "sample.json", source: srcFile, inspect: true }], { kind: "backup" }, "correct-passphrase-123");

  await assert.rejects(() => readArchive(arcFile, "backup", "wrong-passphrase-123", () => {}));

  const bytes = await readFile(arcFile);
  bytes[bytes.length - 5] ^= 0xff; // flip bit in auth tag / ciphertext tail
  const tamperedFile = path.join(base, "tampered.atlas");
  await writeFile(tamperedFile, bytes);
  await assert.rejects(() => readArchive(tamperedFile, "backup", "correct-passphrase-123", () => {}));

  // 3. Secret scanner blocks embedded credentials in text files
  const secretFile = path.join(base, "leak.json");
  await writeFile(secretFile, `{"token":"ghp_${"A".repeat(36)}"}\n`, "utf8");
  const leakArc = path.join(base, "leak.atlas");
  await assert.rejects(
    () => writeArchive(leakArc, [{ name: "leak.json", source: secretFile, inspect: true }], { kind: "backup" }, "correct-passphrase-123"),
    /potential credential/i,
  );
});

test("AEGIS TM-04/05/06: Unsafe content links, live adapter 403 lock, and static _headers sandbox enforced", async () => {
  // TM-04: unsafe content links blocked by schema validator
  const errors = validateContent({
    schemaVersion: 1,
    homepage: { hero: { eyebrow: "A", title: "B", description: "C", titleAccent: "D", tagline: "E", note: "", actions: [{ label: "Bad", href: "javascript:alert(1)" }, { label: "Ok", href: "/" }] } },
  });
  assert.ok(errors.length > 0);

  // TM-05: Cloudflare live adapter fails closed when disabled
  const adapter = createCloudflareStaticAssetsAdapter();
  await assert.rejects(
    () => adapter.initiateDeploy({ artifactDir: ".", settings: { deploymentMode: "disabled", cloudflareAccount: "", cloudflareProject: "" } }),
    (err) => err.status === 403,
  );

  // TM-06: Static _headers enforces frame-ancestors 'none' and /downloads/* sandbox
  const headersText = pagesHeaders({ preview: true, downloads: new Set(["downloads/spec.pdf"]) });
  assert.match(headersText, /frame-ancestors 'none'/);
  assert.match(headersText, /\/downloads\/\*[\s\S]*Content-Security-Policy: default-src 'none'; sandbox/);
});
