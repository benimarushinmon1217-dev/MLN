import { mkdtemp, realpath, rm } from "node:fs/promises";
import path from "node:path";
import { AtlasError, git, shaPattern } from "./core.mjs";

const branchRef = /^refs\/heads\/[A-Za-z0-9][A-Za-z0-9/-]*$/;

export async function refValue(repository, ref, hooks = {}) {
  if (!branchRef.test(ref)) throw new AtlasError("Invalid Git branch reference.");
  const result = await git(repository, ["show-ref", "--verify", "--hash", ref], { ...hooks, onLog: undefined, allow: [0, 1, 128] });
  if (result.code !== 0) return null;
  const revision = result.stdout.trim();
  if (!shaPattern.test(revision)) throw new AtlasError("Git returned an invalid revision.");
  return revision;
}

export async function bareRepository(target, hooks) {
  if (!target || path.relative(target, await realpath(target).catch(() => path.dirname(target))) ||
      (await git(target, ["rev-parse", "--is-bare-repository"], hooks)).stdout.trim() !== "true") {
    throw new AtlasError("Configure a regular, separate bare Git repository.");
  }
  return target;
}

export async function transferLocalBranch({ source, target, ref, revision, workspace }, hooks = {}) {
  if (!shaPattern.test(revision) || await refValue(source, ref, hooks) !== revision) {
    throw new AtlasError("The source branch changed. Verify its exact revision and retry.", 409);
  }
  const directory = await mkdtemp(path.join(workspace, "git-transfer-"));
  const bundle = path.join(directory, "transfer.bundle");
  try {
    await git(source, ["bundle", "create", bundle, ref], hooks);
    const listed = (await git(target, ["bundle", "list-heads", bundle, ref], hooks)).stdout.trim();
    if (listed !== `${revision} ${ref}`) throw new AtlasError("The Git bundle does not match the expected branch.", 409);
    await git(target, ["bundle", "unbundle", bundle], hooks);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

export async function acceptFastForward(repository, ref, revision, base, hooks = {}) {
  if (!shaPattern.test(revision) || (base && !shaPattern.test(base)) || !branchRef.test(ref)) throw new AtlasError("Invalid Git acceptance revision.");
  if (base && (await git(repository, ["merge-base", "--is-ancestor", base, revision], { ...hooks, allow: [0, 1] })).code !== 0) {
    throw new AtlasError("That revision cannot fast-forward the target branch.", 409);
  }
  await git(repository, ["update-ref", ref, revision, base ?? "0".repeat(revision.length)], hooks);
}
