import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { resolveSiteBuild, withLocalPreviewSamples } from "../src/lib/site-build.mjs";
import approved from "../src/content/approved.json" with { type: "json" };
import { publishedBulletins } from "../src/lib/publication-policy.mjs";
import { planPublicFiles } from "../scripts/public-files.mjs";
import { pagesHeaders, protectDocument } from "../scripts/security-headers.mjs";

test("Only release settings emit a public canonical origin", () => {
  const release = (origin) => resolveSiteBuild({ MLN_BUILD_MODE: "release", NEXT_PUBLIC_SITE_URL: origin });
  assert.equal(release("https://www.mln-evidence.com/").origin, "https://www.mln-evidence.com");
  for (const origin of [undefined, "https://example.invalid", "https://preview.example.com",
    "https://yourdomain.com", "https://mln.pages.dev", "https://mln-evidence.com:443",
    "http://mln-evidence.com", "https://mln-evidence.com/path", "https://user@mln-evidence.com",
    "https://mln-evidence.com/?preview=1", "https://mln-evidence.com/#top"]) {
    assert.throws(() => release(origin), /NEXT_PUBLIC_SITE_URL/);
  }
  assert.equal(resolveSiteBuild({ NEXT_PUBLIC_SITE_URL: "https://www.mln-evidence.com" }).origin, undefined);
});

test("Local samples and private drafts are rejected by CI, Pages and release builds", () => {
  for (const flag of ["MLN_REVIEW_SAMPLES", "MLN_ATLAS_PREVIEW"]) {
    assert.equal(resolveSiteBuild({ [flag]: "1" }).mode, "preview");
    for (const env of [{ CI: "1" }, { CF_PAGES: "1" }, { GITHUB_ACTIONS: "true" },
      { MLN_BUILD_MODE: "release", NEXT_PUBLIC_SITE_URL: "https://mln-evidence.com" }]) {
      assert.throws(() => resolveSiteBuild({ [flag]: "1", ...env }), /limited to local previews/);
    }
  }
});

test("local preview inspection includes assets from its preview-only content scope", () => {
  const leaderAsset = approved.aboutPage.leadership[0].image.src.slice(1);
  const gatedContent = { ...approved, aboutPage: { ...approved.aboutPage, showLeadership: false } };
  const withoutSamples = planPublicFiles(process.cwd(), { MLN_BUILD_MODE: "preview", MLN_REVIEW_SAMPLES: "0" }, gatedContent);
  assert.equal(withoutSamples.publish.has(leaderAsset), false);
  const env = withLocalPreviewSamples({ MLN_BUILD_MODE: "preview" });
  assert.equal(env.MLN_REVIEW_SAMPLES, "1");
  assert.ok(planPublicFiles(process.cwd(), env, gatedContent).publish.has(leaderAsset));
});

test("Published bulletins respect the active date window and explicit status", () => {
  const entry = { publicationDate: "2026-12-01", expiresOn: "2026-12-12" };
  const entries = [entry, { ...entry, isDemo: true }, { ...entry, publication: "archived" },
    { ...entry, expiresOn: "2026-12-11" }, { ...entry, expiresOn: undefined, publicationDate: "2026-12-13" }];
  assert.deepEqual(publishedBulletins(entries, "2026-12-12"), [entry]);
});

test("Generated document policy pins distinct inline scripts", () => {
  const script = "globalThis.rendered = true;\n";
  const hash = createHash("sha256").update(script).digest("base64");
  const document = `<html><head><meta charset="utf-8"/><script>${script}</script></head><body><script>${script}</script></body></html>`;
  const secured = protectDocument(document);
  assert.ok(secured.includes(`charset="utf-8"/><meta http-equiv="Content-Security-Policy" content="script-src 'self' 'sha256-${hash}'; script-src-attr 'none'"/>`));
  assert.equal(secured.split(hash).length - 1, 1);
  assert.ok(!secured.includes("unsafe-inline"));
  assert.throws(() => protectDocument("<html><head></head></html>"), /Could not place/);
  const headers = pagesHeaders({ preview: false, downloads: new Set(["downloads/fixture.pdf"]) });
  assert.match(headers, /frame-ancestors 'none'/);
  assert.match(headers, /\/downloads\/\*[\s\S]+default-src 'none'; sandbox/);
});
