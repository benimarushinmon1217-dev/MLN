import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

export function assertCommittedInputs(root, names) {
  const git = (args, input) => execFileSync("git", args, { cwd: root, input, encoding: "utf8", windowsHide: true });
  const paths = [...new Set(names)].sort();
  assert.ok(paths.length && paths.every((name) => /^(?:src\/content\/approved\.json|public\/[a-z0-9/_.-]+|hosting\/static-media\/video-manifest\.mjs|scripts\/check-staging-static-media\.mjs)$/i.test(name) && !name.split("/").includes("..")), "Invalid staging input path.");
  const tree = new Map(git(["ls-tree", "-rz", "HEAD", "--", "src/content/approved.json", "public", "hosting/static-media", "scripts/check-staging-static-media.mjs"]).split("\0").filter(Boolean).map((line) => {
    const match = /^(100644|100755) blob ([0-9a-f]+)\t(.+)$/.exec(line);
    return match ? [match[3], match[2]] : [null, null];
  }));
  const untracked = paths.filter((name) => !tree.has(name));
  assert.equal(untracked.length, 0, `Staging inputs absent from HEAD: ${untracked.join(", ")}`);
  const hashes = git(["hash-object", "--stdin-paths"], paths.join("\n") + "\n").trim().split(/\r?\n/);
  const changed = paths.filter((name, index) => tree.get(name) !== hashes[index]);
  assert.equal(changed.length, 0, `Staging inputs differ from HEAD: ${changed.join(", ")}`);
}
