import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { assertNoReviewSamples } from "../scripts/check-staging-samples.mjs";
import { assertNoPagesFunctionArtifacts } from "../scripts/check-staging-static-media.mjs";

test("static staging exports reject Pages Function artifacts", (t) => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "mln-static-staging-test-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(path.join(dir, "index.html"), "Static page");
  assert.equal(assertNoPagesFunctionArtifacts(dir), true);
  for (const name of ["_worker.js", "_routes.json"]) {
    writeFileSync(path.join(dir, name), "must not ship");
    assert.throws(() => assertNoPagesFunctionArtifacts(dir), /Workers Free staging/);
    rmSync(path.join(dir, name));
  }
  const functions = path.join(dir, "functions");
  mkdirSync(functions);
  writeFileSync(path.join(functions, "index.js"), "must not ship");
  assert.throws(() => assertNoPagesFunctionArtifacts(dir), /Workers Free staging/);
});

test("staging export rejects sample routes and embedded references", (t) => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "mln-staging-test-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const content = { bulletins: [{ slug: "sample-only", title: "Sample Only", isDemo: true }] };
  writeFileSync(path.join(dir, "index.html"), "Approved content");
  assert.equal(assertNoReviewSamples(dir, content), 1);
  writeFileSync(path.join(dir, "index.html"), "See /bulletin/sample-only/");
  assert.throws(() => assertNoReviewSamples(dir, content), /Review sample content/);
});
