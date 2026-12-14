import { lstat, mkdir, open, readdir, readFile, realpath, rm, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { inspectReferences } from "../src/content/schema.mjs";
import { AtlasError, contentPath, digest, readJson, saveJson, time, token, within } from "./core.mjs";

const managedPublicPathPattern = /^public\/media\/([a-f0-9]{64})(?:(-sm|-thumb)?\.(webp)|\.(pdf|mp4))$/;
const managedSrcPattern = /^\/media\/([a-f0-9]{64})(?:(-sm|-thumb)?\.(webp)|\.(pdf|mp4))$/;
const batchIdPattern = /^[a-z0-9][a-z0-9._-]{1,64}$/i;
const releaseDirPattern = /^[0-9a-f]{16}$/;
const mimeByExt = { webp: "image/webp", pdf: "application/pdf", mp4: "video/mp4" };

function mediaIdFromPath(relPath) {
  const match = managedPublicPathPattern.exec(relPath);
  if (!match) return null;
  const mediaId = match[1];
  const ext = match[3] || match[4];
  const suffix = match[2] || "";
  const variant = ext === "webp" ? (suffix === "-sm" ? "small" : suffix === "-thumb" ? "thumbnail" : "web") : "web";
  return { mediaId, ext, variant, type: mimeByExt[ext] || "application/octet-stream" };
}

function mediaIdFromSrc(src) {
  const match = managedSrcPattern.exec(src);
  if (!match) return null;
  return { mediaId: match[1], ext: match[3] || match[4], variantSuffix: match[2] || "" };
}

function collectContentRefs(doc, source, detailPrefix) {
  const refs = [];
  if (!doc || typeof doc !== "object" || Array.isArray(doc)) {
    throw new Error(`Invalid JSON object structure in ${detailPrefix}.`);
  }
  for (const { kind, target, owner } of inspectReferences(doc)) {
    if (kind !== "asset") continue;
    const parsed = mediaIdFromSrc(target);
    if (!parsed) continue;
    refs.push({
      mediaId: parsed.mediaId,
      target: `public${target}`,
      source,
      detail: `${detailPrefix}: ${owner} -> ${target}`,
    });
  }
  return refs;
}

function samePath(a, b) {
  const ra = path.resolve(a);
  const rb = path.resolve(b);
  return process.platform === "win32" ? ra.toLowerCase() === rb.toLowerCase() : ra === rb;
}

function normalizedWithin(parent, target) {
  return process.platform === "win32"
    ? within(path.resolve(parent).toLowerCase(), path.resolve(target).toLowerCase())
    : within(path.resolve(parent), path.resolve(target));
}

async function assertRealSubdirIfExists(parentDir, childName) {
  const target = path.join(parentDir, childName);
  let info;
  try {
    info = await lstat(target);
  } catch (error) {
    if (error.code === "ENOENT") return { exists: false, path: target };
    throw error;
  }
  if (info.isSymbolicLink() || !info.isDirectory()) {
    throw new AtlasError(`Directory "${childName}" must be a regular directory, not a symbolic link or file.`, 409);
  }
  const realParent = await realpath(parentDir);
  const realTarget = await realpath(target);
  if (!normalizedWithin(realParent, realTarget) || !samePath(path.join(realParent, childName), realTarget)) {
    throw new AtlasError(`Directory "${childName}" resolves outside its authorized parent.`, 409);
  }
  return { exists: true, path: target, realPath: realTarget };
}

async function safeReadRegularJson(baseDir, relParts, { required = false } = {}) {
  let cursor = await realpath(baseDir);
  for (let i = 0; i < relParts.length; i++) {
    const part = relParts[i];
    const next = path.join(cursor, part);
    let info;
    try {
      info = await lstat(next);
    } catch (error) {
      if (error.code === "ENOENT" && !required) return null;
      throw error;
    }
    if (info.isSymbolicLink()) {
      throw new Error(`Symbolic link encountered at ${relParts.slice(0, i + 1).join("/")}`);
    }
    const isLast = i === relParts.length - 1;
    if (isLast && !info.isFile()) {
      throw new Error(`Expected regular file at ${relParts.join("/")}`);
    }
    if (!isLast && !info.isDirectory()) {
      throw new Error(`Expected regular directory at ${relParts.slice(0, i + 1).join("/")}`);
    }
    const actual = await realpath(next);
    if (!normalizedWithin(cursor, actual)) {
      throw new Error(`Path escapes authorized directory at ${relParts.slice(0, i + 1).join("/")}`);
    }
    cursor = actual;
  }
  const raw = await readFile(cursor, "utf8");
  return { raw, data: JSON.parse(raw), sha256: digest(raw) };
}

function summarizeCategories(items) {
  const counts = { total: items.length, referenced: 0, protected: 0, orphan: 0, unknown: 0 };
  const bytes = { total: 0, referenced: 0, protected: 0, orphan: 0, unknown: 0 };
  for (const item of items) {
    counts[item.classification] += 1;
    bytes[item.classification] += item.bytes;
    bytes.total += item.bytes;
  }
  return { counts, bytes };
}

export function createMediaLifecycle({ root, state, quarantineTestHook } = {}) {
  const resolvedRoot = path.resolve(root);
  const resolvedState = path.resolve(state);
  let mutex = Promise.resolve();

  function withLock(fn) {
    const previous = mutex;
    let release;
    mutex = new Promise((resolve) => {
      release = resolve;
    });
    return previous.then(fn).finally(release);
  }

  async function acquireProcessLock() {
    const studioLock = await readJson(path.join(resolvedState, "state.lock"), null).catch(() => ({ invalid: true }));
    if (studioLock) {
      if (studioLock.invalid || !Number.isSafeInteger(studioLock.pid) || studioLock.pid <= 0) {
        throw new AtlasError("Studio state lock needs inspection before media mutations can proceed.", 409);
      }
      if (studioLock.pid !== process.pid) {
        let alive = false;
        try {
          process.kill(studioLock.pid, 0);
          alive = true;
        } catch (probe) {
          if (probe.code !== "ESRCH") alive = true;
        }
        if (alive) {
          throw new AtlasError("Another Studio or scheduled operation currently holds the state lock. Retry after it finishes.", 409);
        }
      }
    }

    const file = path.join(resolvedState, "media-lifecycle.lock");
    const owner = { pid: process.pid, token: token() };
    for (let attempt = 0; attempt < 2; attempt++) {
      let handle;
      try {
        handle = await open(file, "wx", 0o600);
      } catch (error) {
        if (error.code !== "EEXIST") throw error;
        const existing = await readJson(file, null).catch(() => null);
        if (!existing || !Number.isSafeInteger(existing.pid) || existing.pid <= 0) {
          throw new AtlasError("Media lifecycle lock needs inspection before continuing.", 409);
        }
        try {
          process.kill(existing.pid, 0);
        } catch (probe) {
          if (probe.code !== "ESRCH") throw probe;
          const again = await readJson(file, null).catch(() => null);
          if (again?.token === existing.token) await rm(file, { force: true });
          continue;
        }
        throw new AtlasError("Another media lifecycle mutation is currently in progress.", 409);
      }
      try {
        await handle.writeFile(`${JSON.stringify(owner, null, 2)}\n`);
        await handle.sync();
      } finally {
        await handle.close();
      }
      return async () => {
        const current = await readJson(file, null).catch(() => null);
        if (current?.token === owner.token) await rm(file, { force: true });
      };
    }
    throw new AtlasError("Could not acquire media lifecycle mutation lock.", 409);
  }

  async function scanReferences() {
    const blockingErrors = [];
    const warnings = [];
    const refs = [];
    const sourcesChecked = [];
    const sourceDigests = {};
    const releaseRefsById = new Map();

    // 1. Required approved content
    try {
      const approved = await safeReadRegularJson(resolvedRoot, contentPath.split("/"), { required: true });
      sourceDigests.approved = approved.sha256;
      const extracted = collectContentRefs(approved.data, "approved", "src/content/approved.json");
      refs.push(...extracted);
      sourcesChecked.push({ source: "approved", path: contentPath, status: "ok", referenceCount: extracted.length });
    } catch (error) {
      blockingErrors.push({ source: "approved", path: contentPath, message: `Approved content unreadable or invalid: ${error.message}` });
      sourcesChecked.push({ source: "approved", path: contentPath, status: "error", message: error.message });
    }

    // 2. Active Studio draft workspace
    try {
      const draft = await safeReadRegularJson(resolvedState, ["draft.json"]);
      if (draft) {
        sourceDigests.draft = draft.sha256;
        if (!draft.data || typeof draft.data !== "object" || !draft.data.content || !draft.data.base) {
          throw new Error("Draft workspace missing content or base object.");
        }
        const extracted = [
          ...collectContentRefs(draft.data.content, "draft", ".atlas/draft.json (content)"),
          ...collectContentRefs(draft.data.base, "draft", ".atlas/draft.json (base)"),
        ];
        refs.push(...extracted);
        sourcesChecked.push({ source: "draft", path: ".atlas/draft.json", status: "ok", referenceCount: extracted.length });
      } else {
        sourcesChecked.push({ source: "draft", path: ".atlas/draft.json", status: "absent", referenceCount: 0 });
      }
    } catch (error) {
      blockingErrors.push({ source: "draft", path: ".atlas/draft.json", message: `Draft workspace unreadable or corrupt: ${error.message}` });
      sourcesChecked.push({ source: "draft", path: ".atlas/draft.json", status: "error", message: error.message });
    }

    // 3. Draft autosave checkpoints
    const inspectJsonFolder = async (folderName, sourceKey, extractor) => {
      try {
        const folderCheck = await assertRealSubdirIfExists(resolvedState, folderName);
        if (!folderCheck.exists) {
          sourcesChecked.push({ source: sourceKey, path: `.atlas/${folderName}/`, status: "absent", referenceCount: 0 });
          return;
        }
        const entries = (await readdir(folderCheck.path, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name));
        let count = 0;
        const folderDigests = [];
        for (const entry of entries) {
          if (entry.isSymbolicLink() || (!entry.isFile() && !entry.isDirectory())) {
            throw new Error(`Unsafe entry "${entry.name}" in .atlas/${folderName}/`);
          }
          if (!entry.isFile() || !entry.name.endsWith(".json")) continue;
          const loaded = await safeReadRegularJson(resolvedState, [folderName, entry.name], { required: true });
          folderDigests.push(`${entry.name}:${loaded.sha256}`);
          const extracted = extractor(loaded.data, `.atlas/${folderName}/${entry.name}`);
          refs.push(...extracted);
          count += extracted.length;
        }
        sourceDigests[sourceKey] = digest(folderDigests.join("|"));
        sourcesChecked.push({ source: sourceKey, path: `.atlas/${folderName}/`, status: "ok", referenceCount: count });
      } catch (error) {
        blockingErrors.push({ source: sourceKey, path: `.atlas/${folderName}/`, message: `${sourceKey} source unreadable or corrupt: ${error.message}` });
        sourcesChecked.push({ source: sourceKey, path: `.atlas/${folderName}/`, status: "error", message: error.message });
      }
    };

    await inspectJsonFolder("draft-checkpoints", "draft-checkpoint", (data, label) => [
      ...collectContentRefs(data.content, "draft-checkpoint", `${label} (content)`),
      ...(data.base ? collectContentRefs(data.base, "draft-checkpoint", `${label} (base)`) : []),
    ]);

    await inspectJsonFolder("local-source-backups", "local-source-backup", (data, label) =>
      collectContentRefs(data.content ?? data.doc ?? data, "local-source-backup", label),
    );

    // 4. Prepared / historical release revisions
    try {
      const releasesCheck = await assertRealSubdirIfExists(resolvedState, "releases");
      if (!releasesCheck.exists) {
        sourcesChecked.push({ source: "release", path: ".atlas/releases/", status: "absent", referenceCount: 0 });
      } else {
        const entries = (await readdir(releasesCheck.path, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name));
        let refCount = 0;
        const relDigests = [];
        for (const entry of entries) {
          if (entry.isSymbolicLink()) throw new Error(`Symbolic link in .atlas/releases/${entry.name}`);
          if (entry.isFile() && entry.name === "promotion.json") {
            const promo = await safeReadRegularJson(resolvedState, ["releases", "promotion.json"], { required: true });
            relDigests.push(`promotion:${promo.sha256}`);
            continue;
          }
          if (!entry.isDirectory()) continue;
          if (!releaseDirPattern.test(entry.name)) {
            throw new Error(`Unexpected release directory "${entry.name}" in .atlas/releases/`);
          }
          const thisReleaseRefs = [];
          const priv = await safeReadRegularJson(resolvedState, ["releases", entry.name, "private.json"]);
          if (priv) {
            relDigests.push(`${entry.name}:private:${priv.sha256}`);
            if (priv.data.candidate) {
              thisReleaseRefs.push(...collectContentRefs(priv.data.candidate, "release", `.atlas/releases/${entry.name}/private.json (candidate)`));
            }
            if (priv.data.workspace?.content) {
              thisReleaseRefs.push(...collectContentRefs(priv.data.workspace.content, "release", `.atlas/releases/${entry.name}/private.json (workspace.content)`));
            }
            if (priv.data.workspace?.base) {
              thisReleaseRefs.push(...collectContentRefs(priv.data.workspace.base, "release", `.atlas/releases/${entry.name}/private.json (workspace.base)`));
            }
          }
          const rev = await safeReadRegularJson(resolvedState, ["releases", entry.name, "review.json"]);
          if (rev) {
            relDigests.push(`${entry.name}:review:${rev.sha256}`);
            for (const f of rev.data.files ?? []) {
              const parsed = mediaIdFromPath(String(f));
              if (parsed) {
                thisReleaseRefs.push({
                  mediaId: parsed.mediaId,
                  target: String(f),
                  source: "release",
                  detail: `.atlas/releases/${entry.name}/review.json (files) -> ${f}`,
                });
              }
            }
          }
          releaseRefsById.set(entry.name, thisReleaseRefs);
          refs.push(...thisReleaseRefs);
          refCount += thisReleaseRefs.length;
        }
        sourceDigests.release = digest(relDigests.join("|"));
        sourcesChecked.push({ source: "release", path: ".atlas/releases/", status: "ok", referenceCount: refCount });
      }
    } catch (error) {
      blockingErrors.push({ source: "release", path: ".atlas/releases/", message: `Release revisions unreadable or corrupt: ${error.message}` });
      sourcesChecked.push({ source: "release", path: ".atlas/releases/", status: "error", message: error.message });
    }

    // 5. Active & queued schedules
    try {
      const sched = await safeReadRegularJson(resolvedState, ["schedules.json"]);
      if (!sched) {
        sourcesChecked.push({ source: "schedule", path: ".atlas/schedules.json", status: "absent", referenceCount: 0 });
      } else {
        if (!Array.isArray(sched.data)) throw new Error("schedules.json must be a JSON array.");
        sourceDigests.schedule = sched.sha256;
        let count = 0;
        for (const item of sched.data) {
          if (!item || typeof item !== "object") throw new Error("Malformed schedule entry in schedules.json.");
          if (["scheduled", "running"].includes(item.state)) {
            const relRefs = releaseRefsById.get(item.releaseId);
            if (!relRefs) {
              throw new Error(`Scheduled revision "${item.releaseId}" is missing from .atlas/releases/.`);
            }
            for (const r of relRefs) {
              refs.push({
                ...r,
                source: "schedule",
                detail: `Schedule ${item.id} (${item.state}, release ${item.releaseId}) via ${r.detail}`,
              });
              count++;
            }
          }
        }
        sourcesChecked.push({ source: "schedule", path: ".atlas/schedules.json", status: "ok", referenceCount: count });
      }
    } catch (error) {
      blockingErrors.push({ source: "schedule", path: ".atlas/schedules.json", message: `Schedules unreadable or missing linked release: ${error.message}` });
      sourcesChecked.push({ source: "schedule", path: ".atlas/schedules.json", status: "error", message: error.message });
    }

    // 6. Offline / encrypted backup archives (fail closed whenever uninspectable archives exist)
    try {
      const backupsCheck = await assertRealSubdirIfExists(resolvedState, "backups");
      let archiveCount = 0;
      const archiveDirs = [];
      if (backupsCheck.exists) {
        const names = (await readdir(backupsCheck.path)).filter((n) => /\.(?:atlas|tar\.gz)$/i.test(n));
        if (names.length > 0) {
          archiveCount += names.length;
          archiveDirs.push(".atlas/backups/");
        }
      }
      const cfg = await safeReadRegularJson(resolvedState, ["config.json"]).catch(() => null);
      const externalDest = typeof cfg?.data?.backupDestination === "string" ? cfg.data.backupDestination.trim() : "";
      if (externalDest) {
        try {
          const extInfo = await lstat(externalDest);
          if (!extInfo.isDirectory() || extInfo.isSymbolicLink()) {
            throw new Error("Configured backup destination is not a regular directory.");
          }
          const extArchives = (await readdir(externalDest)).filter((n) => /\.(?:atlas|tar\.gz)$/i.test(n));
          if (extArchives.length > 0) {
            archiveCount += extArchives.length;
            archiveDirs.push("configured backup destination");
          }
        } catch (destErr) {
          blockingErrors.push({
            source: "encrypted-backup",
            path: ".atlas/backups/",
            message: `Configured backup destination could not be inspected (${destErr.message}); quarantine is conservatively blocked.`,
          });
          sourcesChecked.push({ source: "encrypted-backup", path: ".atlas/backups/", status: "error", message: destErr.message });
          return { refs, blockingErrors, warnings, sourcesChecked, sourceDigests };
        }
      }
      if (archiveCount > 0) {
        const detailMsg = `${archiveCount} offline/encrypted archive(s) found (${archiveDirs.join(", ")}). Because encrypted archives cannot be inspected read-only without a passphrase, unreferenced media cannot be safely cleared for quarantine.`;
        blockingErrors.push({ source: "encrypted-backup", path: ".atlas/backups/", message: detailMsg });
        sourcesChecked.push({ source: "encrypted-backup", path: ".atlas/backups/", status: "blocked", archiveCount, referenceCount: 0 });
      } else {
        sourcesChecked.push({
          source: "encrypted-backup",
          path: ".atlas/backups/",
          status: backupsCheck.exists ? "ok" : "absent",
          archiveCount: 0,
          referenceCount: 0,
        });
      }
    } catch (error) {
      blockingErrors.push({
        source: "encrypted-backup",
        path: ".atlas/backups/",
        message: `Offline backup directory unreadable or unsafe: ${error.message}`,
      });
      sourcesChecked.push({ source: "encrypted-backup", path: ".atlas/backups/", status: "error", message: error.message });
    }

    return { refs, blockingErrors, warnings, sourcesChecked, sourceDigests };
  }

  async function audit() {
    const publicCheckPromise = assertRealSubdirIfExists(resolvedRoot, "public");
    const refDataPromise = scanReferences();
    const [{ blockingErrors: rawErrors, warnings, refs, sourcesChecked, sourceDigests }] = await Promise.all([refDataPromise]);
    const blockingErrors = [...rawErrors];

    let entries = [];
    const mediaRelPrefix = "public/media";
    let publicDirOk = false;
    try {
      const pub = await publicCheckPromise;
      publicDirOk = true;
      if (pub.exists) {
        const mediaCheck = await assertRealSubdirIfExists(pub.path, "media");
        if (mediaCheck.exists) {
          const dirEntries = await readdir(mediaCheck.path, { withFileTypes: true });
          dirEntries.sort((a, b) => a.name.localeCompare(b.name));
          entries = await Promise.all(
            dirEntries.map(async (entry) => {
              const relPath = `${mediaRelPrefix}/${entry.name}`;
              const fullPath = path.join(mediaCheck.path, entry.name);
              try {
                const info = await lstat(fullPath);
                if (info.isSymbolicLink() || !info.isFile()) {
                  return { relPath, name: entry.name, regular: false, bytes: 0, sha256: null, kindError: "Symbolic link, junction, or non-regular entry in public/media/." };
                }
                const actualPath = await realpath(fullPath);
                if (!normalizedWithin(mediaCheck.path, actualPath) || !samePath(fullPath, actualPath)) {
                  return { relPath, name: entry.name, regular: false, bytes: 0, sha256: null, kindError: "Entry resolves outside public/media/." };
                }
                const bytes = info.size;
                const data = await readFile(actualPath);
                return { relPath, name: entry.name, regular: true, bytes, sha256: digest(data), kindError: null };
              } catch (error) {
                return { relPath, name: entry.name, regular: false, bytes: 0, sha256: null, kindError: `Unreadable file entry: ${error.message}` };
              }
            }),
          );
        }
      }
    } catch (error) {
      blockingErrors.push({
        source: "public/media",
        path: "public/media/",
        message: error.message || "Public media directory could not be safely inspected.",
      });
    }

    // Build mediaId reference index
    const approvedByMediaId = new Map();
    const protectedByMediaId = new Map();
    const missingReferencedFiles = [];
    const presentSet = new Set(entries.filter((e) => e.regular).map((e) => e.relPath));

    for (const r of refs) {
      if (r.source === "approved") {
        if (!approvedByMediaId.has(r.mediaId)) approvedByMediaId.set(r.mediaId, []);
        approvedByMediaId.get(r.mediaId).push(r);
        if (publicDirOk && !presentSet.has(r.target)) {
          missingReferencedFiles.push({ path: r.target, source: r.source, detail: r.detail });
        }
      } else {
        if (!protectedByMediaId.has(r.mediaId)) protectedByMediaId.set(r.mediaId, []);
        protectedByMediaId.get(r.mediaId).push(r);
      }
    }
    if (missingReferencedFiles.length > 0) {
      warnings.push(`${missingReferencedFiles.length} approved /media/ reference(s) are not currently installed in public/media/.`);
    }

    // Group present regular managed files by mediaId to compute related derivatives
    const filesByMediaId = new Map();
    for (const entry of entries) {
      if (!entry.regular) continue;
      const parsed = mediaIdFromPath(entry.relPath);
      if (!parsed) continue;
      if (!filesByMediaId.has(parsed.mediaId)) filesByMediaId.set(parsed.mediaId, []);
      filesByMediaId.get(parsed.mediaId).push(entry.relPath);
    }

    const hasBlocking = blockingErrors.length > 0;
    const items = entries.map((entry) => {
      const parsed = mediaIdFromPath(entry.relPath);
      if (!entry.regular || entry.kindError) {
        return {
          path: entry.relPath,
          name: entry.name,
          mediaId: null,
          mediaType: "unknown",
          variant: null,
          bytes: entry.bytes,
          sha256: entry.sha256,
          classification: "unknown",
          eligibleForQuarantine: false,
          references: [],
          derivatives: [],
          reason: entry.kindError || "Non-regular entry cannot be quarantined.",
        };
      }
      if (!parsed) {
        return {
          path: entry.relPath,
          name: entry.name,
          mediaId: null,
          mediaType: "unknown",
          variant: null,
          bytes: entry.bytes,
          sha256: entry.sha256,
          classification: "unknown",
          eligibleForQuarantine: false,
          references: [],
          derivatives: [],
          reason: "Filename does not match ATLAS content-addressed media pattern (/media/<sha256>...).",
        };
      }

      const derivatives = (filesByMediaId.get(parsed.mediaId) ?? []).filter((p) => p !== entry.relPath);
      const approvedRefs = approvedByMediaId.get(parsed.mediaId) ?? [];
      const protectedRefs = protectedByMediaId.get(parsed.mediaId) ?? [];

      if (approvedRefs.length > 0) {
        return {
          path: entry.relPath,
          name: entry.name,
          mediaId: parsed.mediaId,
          mediaType: parsed.type,
          variant: parsed.variant,
          bytes: entry.bytes,
          sha256: entry.sha256,
          classification: "referenced",
          eligibleForQuarantine: false,
          references: approvedRefs.map(({ source, detail }) => ({ source, detail })).concat(
            protectedRefs.map(({ source, detail }) => ({ source, detail })),
          ),
          derivatives,
          reason: approvedRefs.some((r) => r.target === entry.relPath)
            ? `Referenced by approved content (${approvedRefs[0].detail}).`
            : `Required derivative of referenced asset group ${parsed.mediaId.slice(0, 12)}…`,
        };
      }

      if (protectedRefs.length > 0) {
        const sources = [...new Set(protectedRefs.map((r) => r.source))].join(", ");
        return {
          path: entry.relPath,
          name: entry.name,
          mediaId: parsed.mediaId,
          mediaType: parsed.type,
          variant: parsed.variant,
          bytes: entry.bytes,
          sha256: entry.sha256,
          classification: "protected",
          eligibleForQuarantine: false,
          references: protectedRefs.map(({ source, detail }) => ({ source, detail })),
          derivatives,
          reason: `Protected by ${sources} (${protectedRefs[0].detail}).`,
        };
      }

      if (hasBlocking) {
        return {
          path: entry.relPath,
          name: entry.name,
          mediaId: parsed.mediaId,
          mediaType: parsed.type,
          variant: parsed.variant,
          bytes: entry.bytes,
          sha256: entry.sha256,
          classification: "unknown",
          eligibleForQuarantine: false,
          references: [],
          derivatives,
          reason: `Blocked: unable to confirm unreferenced status because authoritative source(s) failed inspection (${blockingErrors.map((e) => e.source).join(", ")}).`,
        };
      }

      return {
        path: entry.relPath,
        name: entry.name,
        mediaId: parsed.mediaId,
        mediaType: parsed.type,
        variant: parsed.variant,
        bytes: entry.bytes,
        sha256: entry.sha256,
        classification: "orphan",
        eligibleForQuarantine: true,
        references: [],
        derivatives,
        reason: "Verified across approved content, draft workspace, draft checkpoints, local backups, releases, and active schedules with zero references.",
      };
    });

    const summary = summarizeCategories(items);
    const deterministicPayload = JSON.stringify({
      files: items.map((i) => ({ path: i.path, sha256: i.sha256, classification: i.classification })),
      sourceDigests,
      blockingErrors: blockingErrors.map((e) => `${e.source}:${e.path}`).sort(),
    });
    const auditId = digest(deterministicPayload).slice(0, 24);

    return {
      schemaVersion: 1,
      auditId,
      auditedAt: time(),
      readOnly: true,
      canQuarantine: blockingErrors.length === 0 && summary.counts.orphan > 0,
      ...summary,
      sourcesChecked,
      missingReferencedFiles,
      warnings,
      blockingErrors,
      items,
    };
  }

  async function quarantine({ auditId, paths, confirmation } = {}) {
    if (typeof auditId !== "string" || !/^[a-f0-9]{24}$/.test(auditId)) {
      throw new AtlasError("Run a fresh media audit before quarantining files.");
    }
    if (!Array.isArray(paths) || paths.length === 0 || paths.length > 500) {
      throw new AtlasError("Select at least one orphan media file to quarantine.");
    }
    const uniquePaths = [];
    const seen = new Set();
    for (const p of paths) {
      if (typeof p !== "string" || !managedPublicPathPattern.test(p)) {
        throw new AtlasError(`Invalid media path selected for quarantine: ${String(p)}`);
      }
      if (seen.has(p)) {
        throw new AtlasError(`Duplicate selection in quarantine request: ${p}`);
      }
      seen.add(p);
      uniquePaths.push(p);
    }
    const expectedConfirmation = `PRUNE ${uniquePaths.length} FILES`;
    if (confirmation !== expectedConfirmation) {
      throw new AtlasError(`Enter ${expectedConfirmation} to quarantine the selected media files.`);
    }

    return withLock(async () => {
      const releaseProcessLock = await acquireProcessLock();
      try {
      const fresh = await audit();
      if (fresh.blockingErrors.length > 0) {
        throw new AtlasError(
          `Quarantine blocked because authoritative reference sources failed validation: ${fresh.blockingErrors.map((e) => e.source).join(", ")}.`,
          409,
        );
      }
      if (fresh.auditId !== auditId) {
        throw new AtlasError("Audit results are stale because media files or content references changed. Run a fresh audit and review candidates again.", 409);
      }

      const pubLockCheck = await assertRealSubdirIfExists(resolvedRoot, "public");
      const mediaLockCheck = pubLockCheck.exists ? await assertRealSubdirIfExists(pubLockCheck.path, "media") : { exists: false };
      if (!mediaLockCheck.exists) {
        throw new AtlasError("Public media directory is missing.", 409);
      }

      const itemByPath = new Map(fresh.items.map((item) => [item.path, item]));
      const targets = [];
      for (const reqPath of uniquePaths) {
        const entry = itemByPath.get(reqPath);
        if (!entry) {
          throw new AtlasError(`Selected file is no longer present in public/media/: ${reqPath}`, 409);
        }
        if (entry.classification !== "orphan" || !entry.eligibleForQuarantine) {
          throw new AtlasError(`Refusing to quarantine ${reqPath}: classification is "${entry.classification}".`, 409);
        }
        // Reverify live file regular non-symlink & hash right before copy
        const fullSrc = path.join(resolvedRoot, reqPath);
        const info = await lstat(fullSrc);
        if (info.isSymbolicLink() || !info.isFile()) {
          throw new AtlasError(`Refusing to quarantine ${reqPath}: not a regular file.`, 409);
        }
        const actualSrc = await realpath(fullSrc);
        if (!normalizedWithin(mediaLockCheck.realPath, actualSrc) || !samePath(fullSrc, actualSrc)) {
          throw new AtlasError(`Refusing to quarantine ${reqPath}: resolves outside public/media/.`, 409);
        }
        const liveBytes = await readFile(actualSrc);
        if (digest(liveBytes) !== entry.sha256) {
          throw new AtlasError(`File contents changed since audit for ${reqPath}. Run a fresh audit.`, 409);
        }
        targets.push({ entry, fullSrc: actualSrc });
      }

      const trashCheck = await assertRealSubdirIfExists(resolvedState, "trash");
      if (!trashCheck.exists) await mkdir(trashCheck.path, { recursive: true, mode: 0o700 });
      const realTrash = await realpath(trashCheck.path);
      if (!samePath(trashCheck.path, realTrash)) {
        throw new AtlasError("Quarantine trash directory must not be a link.", 409);
      }

      const batchStamp = new Date().toISOString().replace(/[-:.]/g, "");
      const batchId = `q-${batchStamp}-${token().slice(0, 8)}`;
      const batchDir = path.join(realTrash, batchId);
      await mkdir(batchDir, { recursive: false, mode: 0o700 });
      const manifestRel = `.atlas/trash/${batchId}/quarantine-manifest.json`;
      const manifestPath = path.join(batchDir, "quarantine-manifest.json");

      const manifest = {
        schemaVersion: 2,
        batchId,
        createdAt: time(),
        auditId,
        status: "in_progress",
        permanentlyDeleted: false,
        totalFiles: targets.length,
        totalBytes: targets.reduce((sum, t) => sum + t.entry.bytes, 0),
        files: targets.map(({ entry }) => ({
          originalPath: entry.path,
          quarantinePath: `.atlas/trash/${batchId}/${entry.name}`,
          filename: entry.name,
          mediaId: entry.mediaId,
          mediaType: entry.mediaType,
          variant: entry.variant,
          derivatives: entry.derivatives,
          bytes: entry.bytes,
          sha256: entry.sha256,
          referenceVerification: {
            sourcesChecked: fresh.sourcesChecked.map((s) => s.source),
            referenceCount: 0,
            classificationAtQuarantine: "orphan",
          },
          fileStatus: "pending",
        })),
      };
      await saveJson(manifestPath, manifest);

      const movedRecords = [];
      let partialCopiedDest = null;
      try {
        for (let i = 0; i < targets.length; i++) {
          const { entry, fullSrc } = targets[i];
          const manifestEntry = manifest.files[i];
          const destFull = path.join(batchDir, entry.name);

          if (quarantineTestHook) await quarantineTestHook({ index: i, path: entry.path, batchDir, destFull });

          // Single read -> hash verify -> exclusive flushed write -> re-verify before unlinking
          const srcInfo = await lstat(fullSrc);
          if (srcInfo.isSymbolicLink() || !srcInfo.isFile()) {
            throw new AtlasError(`Source file became unsafe before copy: ${entry.path}`, 409);
          }
          const srcBytes = await readFile(fullSrc);
          if (digest(srcBytes) !== entry.sha256) {
            throw new AtlasError(`File contents changed before quarantine copy: ${entry.path}`, 409);
          }
          await writeFile(destFull, srcBytes, { flag: "wx", mode: 0o600, flush: true });
          partialCopiedDest = destFull;
          const copiedSha = digest(await readFile(destFull));
          if (copiedSha !== entry.sha256) {
            throw new AtlasError(`Integrity check failed after copying ${entry.path} into quarantine.`, 500);
          }
          manifestEntry.fileStatus = "copied";
          await saveJson(manifestPath, manifest);

          await unlink(fullSrc);
          partialCopiedDest = null;
          manifestEntry.fileStatus = "quarantined";
          await saveJson(manifestPath, manifest);
          movedRecords.push({ entry, fullSrc, destFull, manifestEntry });
        }
      } catch (error) {
        if (partialCopiedDest) {
          await unlink(partialCopiedDest).catch(() => {});
        }
        let allRolledBack = true;
        for (const moved of movedRecords.reverse()) {
          try {
            const existsDest = await lstat(moved.destFull).catch(() => null);
            const existsOrig = await lstat(moved.fullSrc).catch(() => null);
            if (!existsOrig && existsDest?.isFile()) {
              const trashBytes = await readFile(moved.destFull);
              if (digest(trashBytes) === moved.entry.sha256) {
                await writeFile(moved.fullSrc, trashBytes, { flag: "wx", mode: 0o644, flush: true });
                if (digest(await readFile(moved.fullSrc)) === moved.entry.sha256) {
                  await unlink(moved.destFull).catch(() => {});
                  moved.manifestEntry.fileStatus = "rolled_back";
                  continue;
                }
              }
            }
            allRolledBack = false;
          } catch {
            allRolledBack = false;
          }
        }
        manifest.status = allRolledBack ? "rolled_back" : "partial_failure";
        manifest.error = error.message;
        manifest.finishedAt = time();
        await saveJson(manifestPath, manifest);
        throw new AtlasError(
          allRolledBack
            ? `Quarantine aborted and all moved files were restored cleanly: ${error.message}`
            : `Quarantine stopped mid-batch (${manifestRel} holds recovery records): ${error.message}`,
          error.status || 500,
        );
      }

      manifest.status = "quarantined";
      manifest.finishedAt = time();
      await saveJson(manifestPath, manifest);
      return manifest;
      } finally {
        await releaseProcessLock();
      }
    });
  }

  function normalizeManifest(raw, batchDirName) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return { valid: false, error: "Manifest is not a JSON object." };
    }
    const isV2 = raw.schemaVersion === 2 && typeof raw.batchId === "string" && Array.isArray(raw.files);
    const isLegacyM005 = !raw.schemaVersion && typeof raw.mission === "string" && Array.isArray(raw.files);
    if (!isV2 && !isLegacyM005) {
      return { valid: false, error: "Unsupported or invalid quarantine manifest format." };
    }
    const batchId = isV2 ? raw.batchId : batchDirName;
    const files = raw.files.map((item) => {
      const basename = typeof item.originalPath === "string" ? path.posix.basename(item.originalPath) : "";
      const filename = typeof item.filename === "string" ? item.filename : basename;
      return {
        originalPath: item.originalPath,
        quarantinePath: item.quarantinePath || `.atlas/trash/${batchDirName}/${filename}`,
        filename,
        basename,
        bytes: Number(item.bytes ?? 0),
        sha256: item.sha256,
        mediaType: item.mediaType || mimeByExt[path.posix.extname(filename).slice(1)] || "application/octet-stream",
        fileStatus: item.fileStatus || "quarantined",
        restoredAt: item.restoredAt || null,
      };
    });
    const seenPaths = new Set();
    const seenFilenames = new Set();
    for (const f of files) {
      if (
        typeof f.originalPath !== "string" ||
        !managedPublicPathPattern.test(f.originalPath) ||
        !/^[a-f0-9]{64}$/.test(f.sha256 || "") ||
        !f.filename ||
        f.filename !== f.basename ||
        f.filename.includes("/") ||
        f.filename.includes("\\") ||
        f.filename.includes("..") ||
        seenPaths.has(f.originalPath) ||
        seenFilenames.has(f.filename)
      ) {
        return { valid: false, error: `Invalid or unsafe manifest entry for ${String(f.originalPath)}.` };
      }
      seenPaths.add(f.originalPath);
      seenFilenames.add(f.filename);
    }
    return {
      valid: true,
      legacyFormat: isLegacyM005,
      raw,
      normalized: {
        schemaVersion: raw.schemaVersion ?? 1,
        legacyFormat: isLegacyM005,
        batchId,
        createdAt: raw.createdAt || raw.generatedAt || null,
        status: raw.status || "quarantined",
        permanentlyDeleted: Boolean(raw.permanentlyDeleted),
        totalFiles: files.length,
        totalBytes: files.reduce((s, f) => s + f.bytes, 0),
        files,
      },
    };
  }

  async function listBatches() {
    const trashCheck = await assertRealSubdirIfExists(resolvedState, "trash").catch((err) => ({ error: err.message, exists: false }));
    if (trashCheck.error) return { batches: [], warnings: [trashCheck.error] };
    if (!trashCheck.exists) return { batches: [], warnings: [] };

    const entries = await readdir(trashCheck.path, { withFileTypes: true });
    const batches = [];
    const warnings = [];
    for (const entry of entries) {
      if (entry.isSymbolicLink() || !entry.isDirectory() || !batchIdPattern.test(entry.name)) continue;
      const manifestRel = ["trash", entry.name, "quarantine-manifest.json"];
      const loaded = await safeReadRegularJson(resolvedState, manifestRel).catch((err) => ({ corruptError: err.message }));
      if (!loaded) continue;
      if (loaded.corruptError) {
        warnings.push(`Batch "${entry.name}" manifest is unreadable or corrupt: ${loaded.corruptError}`);
        continue;
      }
      const parsed = normalizeManifest(loaded.data, entry.name);
      if (!parsed.valid) {
        batches.push({
          batchId: entry.name,
          createdAt: null,
          status: "invalid_manifest",
          legacyFormat: false,
          totalFiles: 0,
          totalBytes: 0,
          files: [],
          integrityWarnings: [parsed.error],
          canRestore: false,
        });
        continue;
      }

      const integrityWarnings = [];
      let hasRestorableFile = false;
      const realBatchDir = await realpath(path.join(trashCheck.path, entry.name)).catch(() => null);
      for (const file of parsed.normalized.files) {
        const qFull = path.join(trashCheck.path, entry.name, file.filename);
        const info = await lstat(qFull).catch(() => null);
        if (!info || info.isSymbolicLink() || !info.isFile()) {
          file.presentInTrash = false;
          file.integrityOk = false;
          integrityWarnings.push(`Missing quarantined file: ${file.filename}`);
          continue;
        }
        const qReal = await realpath(qFull).catch(() => null);
        if (!realBatchDir || !qReal || !normalizedWithin(realBatchDir, qReal)) {
          file.presentInTrash = false;
          file.integrityOk = false;
          integrityWarnings.push(`Unsafe quarantined path: ${file.filename}`);
          continue;
        }
        const actualSha = digest(await readFile(qReal));
        if (actualSha !== file.sha256) {
          file.presentInTrash = true;
          file.integrityOk = false;
          integrityWarnings.push(`Hash mismatch in quarantined file: ${file.filename}`);
          continue;
        }
        file.presentInTrash = true;
        file.integrityOk = true;
        hasRestorableFile = true;
      }
      batches.push({
        ...parsed.normalized,
        integrityWarnings,
        canRestore: hasRestorableFile && integrityWarnings.length === 0,
      });
    }

    batches.sort((a, b) => String(b.createdAt || b.batchId).localeCompare(String(a.createdAt || a.batchId)));
    return { batches, warnings };
  }

  async function restore({ batchId, paths, confirmation } = {}) {
    if (typeof batchId !== "string" || !batchIdPattern.test(batchId)) {
      throw new AtlasError("Invalid quarantine batch identifier.");
    }
    const expectedConfirmation = `RESTORE ${batchId}`;
    if (confirmation !== expectedConfirmation) {
      throw new AtlasError(`Enter ${expectedConfirmation} to restore the selected batch.`);
    }

    return withLock(async () => {
      const releaseProcessLock = await acquireProcessLock();
      try {
      const trashCheck = await assertRealSubdirIfExists(resolvedState, "trash");
      if (!trashCheck.exists) throw new AtlasError(`Quarantine batch "${batchId}" was not found.`, 404);
      const batchCheck = await assertRealSubdirIfExists(trashCheck.path, batchId);
      if (!batchCheck.exists) throw new AtlasError(`Quarantine batch "${batchId}" was not found.`, 404);

      const loaded = await safeReadRegularJson(resolvedState, ["trash", batchId, "quarantine-manifest.json"]);
      if (!loaded) throw new AtlasError(`Quarantine manifest missing for batch "${batchId}".`, 404);

      const parsed = normalizeManifest(loaded.data, batchId);
      if (!parsed.valid) throw new AtlasError(`Invalid quarantine manifest for "${batchId}": ${parsed.error}`, 400);

      const manifestEntries = parsed.normalized.files;
      let selectedEntries = manifestEntries;
      if (paths !== undefined) {
        if (!Array.isArray(paths) || paths.length === 0) {
          throw new AtlasError("Specify at least one file path to restore or omit paths for full batch restore.");
        }
        const entryMap = new Map(manifestEntries.map((item) => [item.originalPath, item]));
        const seen = new Set();
        selectedEntries = [];
        for (const p of paths) {
          if (typeof p !== "string" || !managedPublicPathPattern.test(p)) {
            throw new AtlasError(`Invalid restore destination path: ${String(p)}`);
          }
          if (seen.has(p)) throw new AtlasError(`Duplicate restore path: ${p}`);
          const found = entryMap.get(p);
          if (!found) throw new AtlasError(`Path ${p} is not recorded in batch "${batchId}".`, 404);
          seen.add(p);
          selectedEntries.push(found);
        }
      }

      // Check public/ and public/media/ safety BEFORE copying anything
      const pub = await assertRealSubdirIfExists(resolvedRoot, "public");
      const mediaDirPath = path.join(resolvedRoot, "public", "media");
      let mediaExists = false;
      if (pub.exists) {
        const mediaCheck = await assertRealSubdirIfExists(pub.path, "media");
        mediaExists = mediaCheck.exists;
      }

      // Pre-flight all selected files before mutating destination (single read + integrity verified)
      const realBatchPath = await realpath(batchCheck.path);
      const plan = [];
      for (const entry of selectedEntries) {
        const qFull = path.join(batchCheck.path, entry.filename);
        const qInfo = await lstat(qFull).catch(() => null);
        if (!qInfo) throw new AtlasError(`Missing quarantined asset ${entry.filename} in batch "${batchId}".`, 404);
        if (qInfo.isSymbolicLink() || !qInfo.isFile()) {
          throw new AtlasError(`Quarantined asset ${entry.filename} is not a regular file.`, 409);
        }
        const qReal = await realpath(qFull);
        if (!normalizedWithin(realBatchPath, qReal)) {
          throw new AtlasError(`Quarantined path escapes batch folder: ${entry.filename}`, 400);
        }
        const qBytes = await readFile(qReal);
        if (digest(qBytes) !== entry.sha256) {
          throw new AtlasError(`Integrity check failed: quarantined copy of ${entry.originalPath} does not match recorded SHA-256.`, 409);
        }

        const destFull = path.join(resolvedRoot, entry.originalPath);
        if (mediaExists) {
          const destInfo = await lstat(destFull).catch(() => null);
          if (destInfo) {
            if (destInfo.isSymbolicLink() || !destInfo.isFile()) {
              throw new AtlasError(`Cannot restore ${entry.originalPath}: destination contains a link or directory.`, 409);
            }
            const destSha = digest(await readFile(destFull));
            if (destSha === entry.sha256) {
              plan.push({ entry, qBytes, destFull, action: "identical_present" });
              continue;
            }
            throw new AtlasError(
              `Destination collision for ${entry.originalPath}: a different file already exists at that path and will not be overwritten.`,
              409,
            );
          }
        }
        plan.push({ entry, qBytes, destFull, action: "restore" });
      }

      await mkdir(mediaDirPath, { recursive: true });
      const realMediaDir = await realpath(mediaDirPath);
      const realPubDir = await realpath(path.join(resolvedRoot, "public"));
      if (!normalizedWithin(realPubDir, realMediaDir)) {
        throw new AtlasError("Public media destination resolves outside public/.", 409);
      }

      const restored = [];
      const identicalSkipped = [];
      const restoredAt = time();

      for (const step of plan) {
        if (step.action === "identical_present") {
          identicalSkipped.push(step.entry.originalPath);
          step.entry.fileStatus = "restored";
          step.entry.restoredAt = step.entry.restoredAt || restoredAt;
          continue;
        }
        await writeFile(step.destFull, step.qBytes, { flag: "wx", mode: 0o644, flush: true });
        const destSha = digest(await readFile(step.destFull));
        if (destSha !== step.entry.sha256) {
          throw new AtlasError(`Post-copy hash mismatch while restoring ${step.entry.originalPath}.`, 500);
        }
        restored.push(step.entry.originalPath);
        step.entry.fileStatus = "restored";
        step.entry.restoredAt = restoredAt;
      }

      const manifestPath = path.join(batchCheck.path, "quarantine-manifest.json");
      const allRestored = manifestEntries.every((e) => e.fileStatus === "restored");
      const nextStatus = allRestored ? "restored" : "partially_restored";

      if (parsed.legacyFormat) {
        const updatedLegacy = {
          ...parsed.raw,
          status: nextStatus,
          restoredAt,
          restorationLog: [
            ...(Array.isArray(parsed.raw.restorationLog) ? parsed.raw.restorationLog : []),
            { restoredAt, restored, identicalSkipped },
          ],
        };
        await saveJson(manifestPath, updatedLegacy);
      } else {
        const entryUpdates = new Map(manifestEntries.map((e) => [e.originalPath, e]));
        const updatedFiles = parsed.raw.files.map((orig) => {
          const updated = entryUpdates.get(orig.originalPath);
          return updated
            ? { ...orig, fileStatus: updated.fileStatus, ...(updated.restoredAt ? { restoredAt: updated.restoredAt } : {}) }
            : orig;
        });
        const updatedV2 = { ...parsed.raw, status: nextStatus, lastRestoredAt: restoredAt, files: updatedFiles };
        await saveJson(manifestPath, updatedV2);
      }

      return {
        batchId,
        status: nextStatus,
        restored,
        identicalSkipped,
        totalProcessed: restored.length + identicalSkipped.length,
      };
      } finally {
        await releaseProcessLock();
      }
    });
  }

  return { audit, quarantine, listBatches, restore };
}
