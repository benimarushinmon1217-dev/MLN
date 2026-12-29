import { copyFile, cp, mkdir, readFile, readdir, realpath, rm } from "node:fs/promises";
import path from "node:path";
import { AtlasError, buildEnv, contentPath, digest, git, json, npm, readJson, regularFile, saveJson, secureHttps, shaPattern, time, token } from "./core.mjs";
import { projection, summarizeChanges } from "./drafts.mjs";
import { assertContent, assertExport } from "./health.mjs";
import { resolveSiteBuild } from "../src/lib/site-build.mjs";
import { acceptFastForward, bareRepository, refValue, transferLocalBranch } from "./local-git.mjs";
import { serveDirectory } from "./static.mjs";

const idPattern = /^[0-9a-f]{16}$/;
const checkoutFile = /^(?:src|public|assets|scripts|studio|tests|docs|\.github)\/|^(?:\.gitignore|AGENTS\.md|README\.md|package(?:-lock)?\.json|(?:next|eslint|postcss)\.config\.[a-z]+|tsconfig(?:\.[a-z]+)?\.json)$/;
const sensitive = /(?:^|\/)\.(?:env|atlas)(?:\.|\/|$)|\.(?:pem|pfx|key|bundle|atlasbak)$/i;
const managedFile = /^public\/media\/[a-z0-9.-]+$/;
const identity = ["-c", "user.name=MLN Content Studio", "-c", "user.email=content-studio@localhost", "-c", "commit.gpgsign=false"];

async function snapshot(root, destination, signal) {
  const names = (await git(root, ["-c", "core.quotepath=false", "ls-files", "-z", "--cached", "--others", "--exclude-standard"], { signal })).stdout;
  await mkdir(destination, { recursive: true });
  for (const name of new Set(names.split("\0").filter((item) => checkoutFile.test(item) && !sensitive.test(item)))) {
    signal?.throwIfAborted();
    const file = await regularFile(root, name).catch((error) => {
      if (error.code !== "ENOENT") throw error;
      return null;
    });
    if (!file) continue;
    const target = path.join(destination, name);
    await mkdir(path.dirname(target), { recursive: true });
    await copyFile(file, target);
  }
}

async function dependencies(root, work, origin, hooks) {
  await assertIsolatedWorkspace(root, work);
  const workingLock = await readJson(path.join(work, "package-lock.json"));
  const sourceLock = await readJson(path.join(root, "package-lock.json"));
  const env = buildEnv(origin);
  if (JSON.stringify(workingLock) === JSON.stringify(sourceLock)) {
    await stageInstalledDependencies(root, work, hooks);
    return;
  }
  hooks.onLog?.("The reviewed Git revision has a different lockfile. Installing its pinned dependencies offline.\n");
  await npm(work, ["ci", "--offline", "--ignore-scripts", "--no-audit", "--no-fund"], { ...hooks, env, timeout: 720_000 });
}

async function assertIsolatedWorkspace(root, work) {
  const source = await realpath(root);
  const destination = await realpath(work);
  const relative = path.relative(source, destination);
  const reverse = path.relative(destination, source);
  const sharesVolume = path.parse(source).root.toLowerCase() === path.parse(destination).root.toLowerCase();
  const inside = (value) => !path.isAbsolute(value) && value !== ".." && !value.startsWith(`..${path.sep}`);
  if (sharesVolume && (!relative || inside(reverse))) {
    throw new AtlasError("Refusing to install release dependencies into the source checkout or one of its parent directories.", 409);
  }
}

export async function stageInstalledDependencies(root, work, hooks = {}) {
  await assertIsolatedWorkspace(root, work);
  const source = await realpath(path.join(root, "node_modules"));
  if (process.env.npm_config_cache) {
    hooks.onLog?.("Installing locked dependencies from the configured offline npm cache inside the isolated workspace.\n");
    await npm(work, ["ci", "--offline", "--ignore-scripts", "--no-audit", "--no-fund"], {
      ...hooks, env: buildEnv("https://example.invalid"), timeout: 720_000,
    });
    return;
  }
  hooks.onLog?.("Copying installed dependencies into the isolated workspace for its static build.\n");
  await cp(source, path.join(work, "node_modules"), {
    recursive: true,
    dereference: true,
    force: false,
    errorOnExist: true,
    filter: (file) => { hooks.signal?.throwIfAborted(); return path.basename(file) !== ".cache"; },
  });
}

function copyFingerprint(html) {
  const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1];
  if (!main) return null;
  const text = main.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<!--[\s\S]*?-->|<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  return digest(text);
}

function checkRoutes(changes) {
  const routes = new Set(["/"]);
  for (const item of changes) {
    const section = { products: "products", bulletins: "bulletin", resources: "resources", services: "services",
      aboutPage: "about", company: "about", contactPage: "contact", productsPage: "products", servicesPage: "services", bulletinPage: "bulletin" }[item.section];
    if (!section) continue;
    routes.add(`/${section}/`);
    if (["products", "bulletin", "resources"].includes(section)) {
      if (item.slug) routes.add(`/${section}/${item.slug}/`);
      if (item.previousSlug) routes.add(`/${section}/${item.previousSlug}/`);
    }
  }
  return routes;
}

async function exportFingerprints(directory, changes) {
  const result = [];
  for (const route of checkRoutes(changes)) {
    const html = await readFile(path.join(directory, route.slice(1), "index.html"), "utf8").catch((error) => {
      if (error.code !== "ENOENT") throw error;
      return null;
    });
    result.push({ route, status: html === null ? 404 : 200, digest: html === null ? null : copyFingerprint(html) });
  }
  return result;
}

async function committed(root, ref, options) {
  const id = (await git(root, ["rev-parse", "--verify", "--end-of-options", `${ref}^{commit}`], options)).stdout.trim();
  if (!shaPattern.test(id)) throw new AtlasError("Release base must be a Git commit.");
  return id;
}

async function checkout(repository, source, revision, reference, hooks) {
  await mkdir(repository, { recursive: true });
  const symbolic = (await git(source, ["rev-parse", "--symbolic-full-name", reference], { ...hooks, onLog: undefined })).stdout.trim();
  const selected = /^(?:HEAD|refs\/(?:heads|tags)\/[a-z0-9/-]+)$/i.test(symbolic) ? [symbolic] : ["--all"];
  const bundle = path.join(path.dirname(repository), "base.bundle");
  try {
    await git(source, ["bundle", "create", bundle, ...selected], hooks);
    await git(repository, ["init", "--quiet"], hooks);
    await git(repository, ["bundle", "unbundle", bundle], hooks);
  } finally {
    await rm(bundle, { force: true });
  }
  await git(repository, ["checkout", "--quiet", "--detach", revision], hooks);
  // Next loads dotenv files from its project root. Source commits must stay credential-free.
  const names = (await git(repository, ["ls-files", "-z"], { ...hooks, onLog: undefined })).stdout.split("\0").filter(Boolean);
  if (names.some((name) => sensitive.test(name) && !name.endsWith(".env.example"))) throw new AtlasError("A tracked private file is present in the proposed base.", 422);
}

export function createPublishing({ root, state, drafts, media, config }) {
  const releases = path.join(state, "releases");
  const previews = path.join(state, "previews");
  const promotion = path.join(releases, "promotion.json");
  let activePreview;
  let activePreviewPath;
  const resolveRelease = (id) => {
    if (!idPattern.test(id)) throw new AtlasError("Invalid release ID.");
    return path.join(releases, id);
  };
  const readReview = async (id) => {
    const result = await readJson(path.join(resolveRelease(id), "review.json"), null);
    if (!result) throw new AtlasError("Release record not found.", 404);
    return result;
  };
  const writeReview = (review) => saveJson(path.join(resolveRelease(review.id), "review.json"), review);

  async function list() {
    const names = await readdir(releases).catch((error) => error.code === "ENOENT" ? [] : Promise.reject(error));
    const reviews = await Promise.all(names.filter((name) => idPattern.test(name)).map((name) => readReview(name).catch(() => null)));
    return reviews.filter(Boolean).sort((left, right) => right.createdAt.localeCompare(left.createdAt));
  }

  async function readiness() {
    const workspace = await drafts.get();
    const settings = await config.read();
    const last = await readJson(promotion, null);
    const source = last ? path.join(resolveRelease(last.id), "work") : root;
    const reference = last ? "refs/heads/atlas-approved" : settings.releaseRef;
    let baseState = "missing";
    try {
      const revision = await committed(source, reference);
      if (last && revision !== last.revision) baseState = "changed";
      else {
        const { stdout } = await git(source, ["show", `${revision}:${contentPath}`]);
        baseState = digest(json(JSON.parse(stdout))) === workspace.baseDigest ? "matching" : "different";
      }
    } catch { /* The selected base is missing or lacks committed approved content. */ }
    let originReady = false;
    try {
      resolveSiteBuild({ MLN_BUILD_MODE: "release", NEXT_PUBLIC_SITE_URL: settings.siteOrigin });
      originReady = true;
    } catch { /* A placeholder or non-release origin cannot produce the public build. */ }
    const readyCount = Object.values(workspace.decisions).filter((choice) => ["ready", "withdraw", "archived"].includes(choice)).length;
    return { baseState, originReady, readyCount, deploymentMode: settings.deploymentMode,
      canPrepare: baseState === "matching" && originReady && readyCount > 0 };
  }

  async function stopPreview() {
    await activePreview?.close();
    activePreview = undefined;
    if (activePreviewPath) await rm(activePreviewPath, { recursive: true, force: true });
    activePreviewPath = undefined;
  }

  async function preview({ mode = "draft" } = {}, hooks = {}) {
    if (!["draft", "approved"].includes(mode)) throw new AtlasError("Invalid preview mode.");
    const work = path.join(previews, token().slice(0, 16));
    const workspace = await drafts.get();
    const approved = mode === "draft" ? projection(workspace, true) : workspace.base;
    assertContent(approved);
    const { siteOrigin } = await config.read();
    try {
      hooks.onLog?.("Copying current showroom templates to a private workspace.\n");
      await snapshot(root, work, hooks.signal);
      await saveJson(path.join(work, contentPath), approved);
      await media.copyReferencedMedia(approved, work);
      await dependencies(root, work, siteOrigin, hooks);
      await npm(work, ["run", "build"], { ...hooks, env: buildEnv(siteOrigin, mode === "draft"), timeout: 360_000 });
      await stopPreview();
      activePreview = await serveDirectory(path.join(work, "out"), { privatePreview: true });
      activePreviewPath = work;
      return { mode, revision: workspace.revision, openedAt: time() };
    } catch (error) {
      await rm(work, { recursive: true, force: true });
      throw error;
    }
  }

  function openPreview(pathname) {
    if (!activePreview) throw new AtlasError("Build the private preview first.", 404);
    return activePreview.open(pathname);
  }

  async function prepare({ restoreId, slugConfirmation } = {}, hooks = {}) {
    const workspace = await drafts.get();
    const settings = await config.read();
    const last = await readJson(promotion, null);
    const source = last ? path.join(resolveRelease(last.id), "work") : root;
    const reference = last ? "refs/heads/atlas-approved" : settings.releaseRef;
    const revision = await committed(source, reference, hooks);
    if (last && revision !== last.revision) throw new AtlasError("The last approved revision changed on disk.", 409);
    const committedText = await git(source, ["show", `${revision}:${contentPath}`], { ...hooks, onLog: undefined })
      .catch(() => { throw new AtlasError("The selected Git base needs a committed Atlas approved-content file. Commit and verify the Atlas implementation in an authorized local release base first.", 409); });
    const base = JSON.parse(committedText.stdout);
    const workingBase = await readJson(path.join(source, contentPath));
    if (digest(json(workingBase)) !== digest(json(base))) {
      throw new AtlasError("The approved file has uncommitted changes. Reconcile the approved source with the selected release base before preparing a review.", 409);
    }
    if (digest(json(base)) !== workspace.baseDigest) throw new AtlasError("Your draft is safe, but its approved source differs from the selected Git release base. Have an authorized operator review the source changes and record or select a matching committed base before preparing an update.", 409);
    let candidate = projection(workspace);
    if (restoreId) {
      const prior = await readReview(restoreId);
      if (!prior.revision) throw new AtlasError("Select a completed local release to restore its preceding content.");
      const restoreSource = path.join(resolveRelease(restoreId), "work");
      candidate = JSON.parse((await git(restoreSource, ["show", `${prior.base}:${contentPath}`], { ...hooks, onLog: undefined })).stdout);
    }
    assertContent(candidate);
    const changes = summarizeChanges(base, candidate);
    if (!changes.length) throw new AtlasError("Mark at least one changed record ready or choose an item to withdraw.");
    if (changes.some((item) => item.action === "updated" && item.previousSlug && item.previousSlug !== item.slug) &&
        slugConfirmation !== "CHANGE PUBLIC URLS") throw new AtlasError("A public URL will change. Review inbound links and enter CHANGE PUBLIC URLS to continue.");
    const id = token().slice(0, 16);
    const directory = resolveRelease(id);
    const work = path.join(directory, "work");
    const review = { id, state: "validating", createdAt: time(), base: revision, origin: settings.siteOrigin,
      draftRevision: workspace.revision, changes, ...(restoreId ? { restoreId } : {}) };
    await writeReview(review);
    try {
      await checkout(work, source, revision, reference, hooks);
      await saveJson(path.join(directory, "private.json"), { version: 1, workspace, candidate });
      await saveJson(path.join(work, contentPath), candidate);
      const copied = await media.copyReferencedMedia(candidate, work);
      await git(work, ["add", "--", contentPath, ...copied.map((item) => `public${item}`)], hooks);
      const commandOptions = { ...hooks, env: buildEnv(settings.siteOrigin), timeout: 900_000 };
      await dependencies(root, work, settings.siteOrigin, hooks);
      await npm(work, ["run", "verify:release"], commandOptions);
      const health = await assertExport(path.join(work, "out"), { content: candidate, origin: settings.siteOrigin, hash: true });
      await rm(path.join(work, "node_modules"), { recursive: true, force: true, maxRetries: 3 });
      const changed = (await git(work, ["diff", "--cached", "--name-only", "-z"], { ...hooks, onLog: undefined })).stdout.split("\0").filter(Boolean);
      if (!changed.includes(contentPath) || changed.some((filename) => filename !== contentPath && !managedFile.test(filename))) {
        throw new AtlasError("The proposed Git tree includes unexpected paths.", 409);
      }
      review.tree = (await git(work, ["write-tree"], hooks)).stdout.trim();
      review.diff = (await git(work, ["diff", "--cached", "--no-ext-diff", "--", contentPath], { ...hooks, onLog: undefined, maxOutput: 8_000_000 })).stdout;
      review.files = changed;
      review.exportDigest = digest(json(health.files));
      review.liveTargets = await exportFingerprints(path.join(work, "out"), changes);
      review.health = { count: health.count, routes: health.routes, bytes: health.bytes, mediaBytes: health.mediaBytes,
        javascriptGzip: health.javascriptGzip, cssGzip: health.cssGzip };
      review.state = "ready";
      review.checkedAt = time();
      await writeReview(review);
      return review;
    } catch (error) {
      review.state = hooks.signal?.aborted ? "cancelled" : "failed";
      review.error = error.message;
      await writeReview(review);
      throw error;
    }
  }

  async function approve({ id, confirmation }, hooks = {}) {
    const review = await readReview(id);
    if (confirmation !== `PUBLISH ${id}`) throw new AtlasError(`Enter PUBLISH ${id} to record the reviewed release.`);
    if (["local", "git-accepted", "remote-building", "remote-failed", "deployed", "live-verified"].includes(review.state)) return review;
    if (!["ready", "publishing"].includes(review.state)) throw new AtlasError("Prepare a successful release first.");
    const directory = resolveRelease(id);
    const work = path.join(directory, "work");
    const { workspace, candidate } = await readJson(path.join(directory, "private.json"));
    const last = await readJson(promotion, null);
    const current = await drafts.get();
    if (current.revision !== workspace.revision && (review.state !== "publishing" || current.baseDigest !== digest(json(candidate)))) {
      throw new AtlasError("The draft changed after this review. Prepare a fresh release.", 409);
    }
    if (review.state === "ready") {
      const source = last ? path.join(resolveRelease(last.id), "work") : root;
      const workingBase = await readJson(path.join(source, contentPath));
      if (digest(json(workingBase)) !== workspace.baseDigest) {
        throw new AtlasError("The approved file changed after this review. Reconcile the source and prepare a fresh release.", 409);
      }
    }
    if ((last && last.id !== id && last.revision !== review.base) ||
        (current.baseDigest !== workspace.baseDigest && current.baseDigest !== digest(json(candidate)))) {
      throw new AtlasError("A different revision was approved after this review. Prepare a fresh release.", 409);
    }
    const head = await committed(work, "HEAD", hooks);
    if (review.state === "ready") {
      const tree = (await git(work, ["write-tree"], hooks)).stdout.trim();
      if (head !== review.base || tree !== review.tree) throw new AtlasError("The staged Git tree changed after review.", 409);
      const health = await assertExport(path.join(work, "out"), { content: candidate, origin: review.origin, hash: true });
      if (digest(json(health.files)) !== review.exportDigest) throw new AtlasError("The export changed after review.", 409);
      review.state = "publishing";
      await writeReview(review);
    }
    if (head === review.base) {
      const tree = (await git(work, ["write-tree"], hooks)).stdout.trim();
      if (tree !== review.tree) throw new AtlasError("The interrupted release no longer matches the reviewed tree.", 409);
      await git(work, [...identity, "commit", "--quiet", "-m", `Approve showroom content ${id}`], hooks);
    }
    const revision = await committed(work, "HEAD", hooks);
    const candidateTree = (await git(work, ["rev-parse", `${revision}^{tree}`], hooks)).stdout.trim();
    const parent = await committed(work, "HEAD~1", hooks);
    if (candidateTree !== review.tree || parent !== review.base) throw new AtlasError("Interrupted release needs manual inspection.", 409);
    const localRef = "refs/heads/atlas-approved";
    const previousLocal = await refValue(work, localRef, hooks);
    if (previousLocal !== revision) {
      if (previousLocal) throw new AtlasError("The local approval ref changed during recovery.", 409);
      await acceptFastForward(work, localRef, revision, null, hooks);
    }
    await drafts.markPublished(workspace, candidate);
    await saveJson(promotion, { id, revision, base: review.base });
    review.revision = revision;
    review.state = "local";
    review.approvedAt = time();
    await writeReview(review);
    return review;
  }

  async function deploy({ id, confirmation }, hooks = {}) {
    const review = await readReview(id);
    if (!review.revision || confirmation !== `DEPLOY ${id}`) throw new AtlasError(`Enter DEPLOY ${id} for an approved local revision.`);
    const settings = await config.read();
    const last = await readJson(promotion, null);
    if (last?.id !== id || settings.siteOrigin !== review.origin) throw new AtlasError("Deploy the latest approved revision to its reviewed site origin.", 409);
    let remote;
    if (settings.deploymentMode === "simulated") remote = await bareRepository(settings.simulationRemote, hooks);
    else if (settings.deploymentMode === "git") {
      remote = (await git(root, ["remote", "get-url", "origin"], { ...hooks, onLog: undefined })).stdout.trim();
      if (!/^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\.git$/.test(remote)) throw new AtlasError("Configure a credential-free HTTPS GitHub origin before enabling deployment.");
    } else throw new AtlasError("Deployment is disabled. Use a disposable simulated remote or an owner-authorized production configuration.", 409);
    const work = path.join(resolveRelease(id), "work");
    const ref = `refs/heads/${settings.productionBranch}`;
    const query = ["ls-remote", "--refs", "--", remote, ref];
    const readRemote = settings.deploymentMode === "simulated" ? () => refValue(remote, ref, hooks) :
      async () => (await git(work, query, hooks)).stdout.trim().split(/\s+/)[0] || null;
    const online = await readRemote();
    if (online !== review.revision) {
      if (online !== review.base && !(settings.deploymentMode === "simulated" && !online)) {
        throw new AtlasError("The deployment branch changed. Reconcile its exact revision before trying again.", 409);
      }
      if (settings.deploymentMode === "simulated") {
        await transferLocalBranch({ source: work, target: remote, ref: "refs/heads/atlas-approved", revision: review.revision, workspace: state }, hooks);
        await acceptFastForward(remote, ref, review.revision, online, hooks);
      } else {
        await git(work, ["-c", "push.followTags=false", "push", "--porcelain", "--", remote, `${review.revision}:${ref}`], hooks);
      }
      const received = await readRemote();
      if (received !== review.revision) throw new AtlasError("Git did not return the expected deployment revision.", 409);
    }
    if (!["remote-building", "remote-failed", "deployed", "live-verified"].includes(review.state)) review.state = "git-accepted";
    review.deployment = { mode: settings.deploymentMode, branch: settings.productionBranch, acceptedAt: review.deployment?.acceptedAt ?? time() };
    await writeReview(review);
    return review;
  }

  async function observe({ id }, { provider, live } = {}) {
    const review = await readReview(id);
    if (!review.deployment) throw new AtlasError("Record Git acceptance before checking deployment.");
    const settings = await config.read();
    if (review.deployment.mode === "simulated" && !provider) return { ...review, unavailable: "The local bare repository has no hosted build provider." };
    if (!provider && !process.env.ATLAS_CF_READ_TOKEN) {
      const outcome = review.liveTargets?.length
        ? live ? await live(review.origin, review.changes) : await verifyLive(review.origin, review.changes, fetch, review.liveTargets)
        : { verified: false, checks: [], unavailable: "This release has no recorded public-route fingerprints." };
      review.live = { ...outcome, verificationMethod: "public-content", checkedAt: time() };
      if (outcome.verified) review.state = "live-verified";
      else if (review.state === "live-verified") review.state = "git-accepted";
      await writeReview(review);
      return review;
    }
    const result = await (provider ?? pagesDeployment)(settings, review.revision, review.deployment.branch);
    if (!result) return { ...review, unavailable: "The provider has no matching production build yet." };
    review.provider = { id: result.id, status: result.status, checkedAt: time() };
    review.state = result.status === "success" ? "deployed" : result.status === "failure" ? "remote-failed" : "remote-building";
    if (result.status === "success") {
      const outcome = live ? await live(review.origin, review.changes) : await verifyLive(review.origin, review.changes, fetch, review.liveTargets);
      review.live = { ...outcome, verificationMethod: "cloudflare-api", checkedAt: time() };
      if (outcome.verified) review.state = "live-verified";
    }
    await writeReview(review);
    return review;
  }

  return { list, readiness, readReview, preview, openPreview, stopPreview, prepare, approve, deploy, observe };
}

export async function pagesDeployment(settings, revision, branch, fetcher = fetch) {
  const tokenValue = process.env.ATLAS_CF_READ_TOKEN;
  if (!settings.cloudflareAccount || !settings.cloudflareProject || !tokenValue) throw new AtlasError("Cloudflare account, project and an authorized read token are required.", 409);
  const url = `https://api.cloudflare.com/client/v4/accounts/${settings.cloudflareAccount}/pages/projects/${settings.cloudflareProject}/deployments?env=production&per_page=10`;
  const response = await fetcher(url, { headers: { Authorization: `Bearer ${tokenValue}` }, redirect: "error", signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new AtlasError(`Cloudflare status request returned HTTP ${response.status}.`, 502);
  const body = await response.json();
  const item = body.result?.find((entry) => entry.environment === "production" &&
    entry.deployment_trigger?.metadata?.commit_hash === revision && entry.deployment_trigger?.metadata?.branch === branch);
  if (!item) return null;
  const stage = item.latest_stage;
  const status = stage?.status === "failure" || stage?.status === "canceled" ? "failure" :
    stage?.name === "deploy" && stage.status === "success" ? "success" : "active";
  return { id: item.id, status };
}

export async function verifyLive(origin, changes, fetcher = fetch, targets) {
  const routes = targets ?? [...checkRoutes(changes)].map((route) => ({ route, status: 200, digest: null }));
  const checks = [];
  for (const expected of routes) {
    const { route } = expected;
    const url = new URL(route, secureHttps(origin, { originOnly: true }));
    try {
      const response = await fetcher(url, { redirect: "manual", signal: AbortSignal.timeout(10_000) });
      if (expected.status === 404) { checks.push({ route, status: response.status, okay: response.status === 404 }); continue; }
      const html = response.ok ? await response.text() : "";
      const canonical = html.match(/<link\b[^>]*\brel="canonical"[^>]*\bhref="([^"]+)"/i)?.[1];
      const supported = canonical && new URL(canonical).origin === url.origin &&
        new URL(canonical).pathname.replace(/\/$/, "") === url.pathname.replace(/\/$/, "");
      const copyMatched = expected.digest === null || copyFingerprint(html) === expected.digest;
      checks.push({ route, status: response.status, okay: Boolean(response.ok && supported && copyMatched), copyMatched });
    } catch { checks.push({ route, status: "unavailable", okay: false }); }
  }
  return { verified: checks.every((item) => item.okay), checks };
}
