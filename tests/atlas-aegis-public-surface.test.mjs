import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

test("AEGIS static guard: Studio UI contains zero raw DOM XSS or eval sinks", async () => {
  const uiDir = path.join(process.cwd(), "studio", "ui");
  const files = (await readdir(uiDir)).filter((f) => f.endsWith(".js"));
  assert.ok(files.length >= 4);
  const dangerous = /\b(?:innerHTML|outerHTML|insertAdjacentHTML)\b|document\.write\s*\(|\beval\s*\(|\bnew\s+Function\s*\(/;
  for (const file of files) {
    const src = await readFile(path.join(uiDir, file), "utf8");
    assert.equal(dangerous.test(src), false, `Disallowed DOM/eval sink found in studio/ui/${file}`);
  }
});

test("AEGIS static guard: Studio and build scripts forbid shell: true and restrict dangerouslySetInnerHTML", async () => {
  for (const dir of ["studio", "scripts"]) {
    const absDir = path.join(process.cwd(), dir);
    const files = (await readdir(absDir)).filter((f) => f.endsWith(".mjs"));
    for (const file of files) {
      const src = await readFile(path.join(absDir, file), "utf8");
      assert.equal(/shell\s*:\s*true/.test(src), false, `Disallowed shell: true found in ${dir}/${file}`);
    }
  }

  // Only layout.tsx (static mln-theme-init) and json-ld.tsx (using serializeJsonLd) may contain dangerouslySetInnerHTML
  const srcRoot = path.join(process.cwd(), "src");
  const entries = await readdir(srcRoot, { recursive: true, withFileTypes: true });
  const hits = [];
  for (const entry of entries) {
    if (!entry.isFile() || !/\.(ts|tsx|js|jsx|mjs)$/.test(entry.name)) continue;
    const full = path.join(entry.parentPath, entry.name);
    const text = await readFile(full, "utf8");
    if (text.includes("dangerouslySetInnerHTML")) {
      hits.push(path.relative(srcRoot, full).replace(/\\/g, "/"));
    }
  }
  assert.deepEqual(hits.sort(), ["app/layout.tsx", "components/content/json-ld.tsx"]);
});

test("AEGIS supply-chain guard: package-lock.json uses lockfileVersion 3", async () => {
  const lock = JSON.parse(await readFile(path.join(process.cwd(), "package-lock.json"), "utf8"));
  assert.equal(lock.lockfileVersion, 3);
  assert.ok(lock.packages && typeof lock.packages[""] === "object");
});
