import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { assertCommittedInputs } from "../scripts/check-staging-inputs.mjs";

test("staging accepts committed inputs and rejects modified, staged and untracked inputs", (t) => {
  const root = mkdtempSync(path.join(os.tmpdir(), "mln-staging-inputs-"));
  t.after(() => {
    assert.equal(path.dirname(root), os.tmpdir());
    assert.ok(path.basename(root).startsWith("mln-staging-inputs-"));
    rmSync(root, { recursive: true, force: true });
  });
  const git = (...args) => execFileSync("git", args, { cwd: root, windowsHide: true, stdio: "ignore" });
  mkdirSync(path.join(root, "src/content"), { recursive: true });
  mkdirSync(path.join(root, "public"));
  const content = "src/content/approved.json", image = "public/image.webp";
  writeFileSync(path.join(root, content), "{}\n");
  writeFileSync(path.join(root, image), "fixture");
  git("init", "--quiet");
  git("add", "--", content, image);
  git("-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid", "commit", "--quiet", "-m", "Fixture");
  assert.doesNotThrow(() => assertCommittedInputs(root, [content, image]));
  writeFileSync(path.join(root, content), '{"changed":true}\n');
  assert.throws(() => assertCommittedInputs(root, [content, image]), /differ from HEAD/);
  git("add", "--", content);
  assert.throws(() => assertCommittedInputs(root, [content, image]), /differ from HEAD/);
  writeFileSync(path.join(root, "public/new.webp"), "untracked");
  assert.throws(() => assertCommittedInputs(root, ["public/new.webp"]), /absent from HEAD/);
  assert.throws(() => assertCommittedInputs(root, ["public/../private"]), /Invalid staging input/);
});
