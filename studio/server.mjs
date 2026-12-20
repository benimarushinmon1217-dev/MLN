import { spawn } from "node:child_process";
import { readFile, realpath } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { marketingAsset, campaignUrl } from "./marketing.mjs";
import { createBackupService } from "./backup.mjs";
import { createConfig } from "./config.mjs";
import { AtlasError, cleanLog, contentPath, lockState, privateState, readJson, regularFile, token } from "./core.mjs";
import { validateContent } from "../src/content/schema.mjs";
import { createDraftStore, projection } from "./drafts.mjs";
import { freshness, inspectExport, sourceDiagnostics } from "./health.mjs";
import { createJobs } from "./jobs.mjs";
import { createMediaLibrary } from "./media.mjs";
import { createMediaLifecycle } from "./media-lifecycle.mjs";
import { createPublishing } from "./publishing.mjs";
import { createProductionBridge } from "./production-bridge.mjs";
import { createReleaseReadiness } from "./release-readiness.mjs";
import { createSchedules } from "./schedules.mjs";
import { createSync } from "./sync.mjs";
import { commands } from "./commands.mjs";
import { boundHost, hasCookie, listen, safeEqual, serveFile } from "./static.mjs";

const repository = fileURLToPath(new URL("../", import.meta.url));
const frontend = fileURLToPath(new URL("./ui/", import.meta.url));
const staticFiles = new Map([["/", "index.html"], ["/studio.css", "studio.css"], ["/studio.js", "studio.js"],
  ["/editor.js", "editor.js"], ["/components.js", "components.js"], ["/media-views.js", "media-views.js"]]);
const documentation = new Map([["manual", "EVERYDAY_MANUAL.md"], ["operator", "README.md"], ["architecture", "ARCHITECTURE.md"], ["recovery", "RECOVERY.md"],
  ["media", "MEDIA.md"], ["state", "EXECUTION_STATE.md"], ["acceptance", "ACCEPTANCE_MATRIX.md"], ["report", "IMPLEMENTATION_REPORT.md"]]);
const csp = ["default-src 'none'", "script-src 'self'", "style-src 'self'", "img-src 'self' blob: data:", "connect-src 'self'",
  "media-src 'self'", "frame-src http://127.0.0.1:*", "frame-ancestors 'none'", "form-action 'self'", "base-uri 'none'"].join("; ");

function send(response, status, value) {
  const body = JSON.stringify(value);
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Content-Length": Buffer.byteLength(body) }).end(body);
}

function download(response, value) {
  if (!/^[a-z0-9._-]+$/i.test(value.filename)) throw new AtlasError("Invalid export filename.");
  response.writeHead(200, { "Content-Type": value.type, "Content-Disposition": `attachment; filename="${value.filename}"`,
    "Content-Length": Buffer.byteLength(value.data) }).end(value.data);
}

async function body(request, limit) {
  if (!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(request.headers["content-type"] ?? "")) {
    throw new AtlasError("Studio mutations require JSON.", 415);
  }
  if (Number(request.headers["content-length"]) > limit) {
    request.resume();
    throw new AtlasError("The request exceeds the upload limit.", 413);
  }
  const parts = [];
  let size = 0;
  for await (const part of request) {
    size += part.length;
    if (size > limit) throw new AtlasError("The request exceeds the upload limit.", 413);
    parts.push(part);
  }
  let parsed;
  try { parsed = JSON.parse(Buffer.concat(parts).toString("utf8")); } catch { throw new AtlasError("Invalid JSON request."); }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new AtlasError("A JSON object is required.");
  return parsed;
}

export async function createServices({ root = repository, state: configuredState = process.env.MLN_ATLAS_STATE } = {}) {
  root = await realpath(root);
  const state = await privateState(root, configuredState);
  const base = { root, state };
  const config = createConfig(base);
  const drafts = createDraftStore(base);
  const media = createMediaLibrary(base);
  const mediaLifecycle = createMediaLifecycle({ ...base, drafts, media });
  const backup = createBackupService(base);
  const publishing = createPublishing({ ...base, config, drafts, media });
  const sync = createSync({ ...base, config, drafts, media });
  const schedules = createSchedules({ ...base, config, publishing });
  const jobs = createJobs(state);
  const operations = commands({ ...base, config, drafts, media, mediaLifecycle, publishing, sync, backup, schedules });
  const productionBridge = createProductionBridge({ ...base, config, drafts, media });
  const releaseReadiness = createReleaseReadiness({
    ...base,
    drafts,
    config,
    publishing,
    schedules,
    backup,
    mediaLifecycle,
    operations,
    productionBridge,
  });
  return { ...base, config, drafts, media, mediaLifecycle, backup, publishing, productionBridge, sync, schedules, jobs, operations, releaseReadiness };
}

export async function startStudio({ port = 0, ...options } = {}) {
  const services = await createServices(options);
  const { root, state, config, drafts, media, mediaLifecycle, backup, publishing, productionBridge, sync, schedules, jobs, operations, releaseReadiness } = services;
  const releaseLock = await lockState(state);
  const session = token();
  const cookie = `mln-studio-${session.slice(0, 10)}`;
  const grant = token();
  const expires = Date.now() + 10 * 60_000;
  const downloads = new Map();
  let used = false;
  let stopped = false;
  let mutating = false;
  let origin;

  function exportAsset(response, value, ticket) {
    if (!ticket) return download(response, value);
    if (Buffer.byteLength(value.data) > 12 * 1024 * 1024) throw new AtlasError("This generated file exceeds the Studio download limit.", 413);
    for (const [key, entry] of downloads) if (entry.expires <= Date.now()) downloads.delete(key);
    if (downloads.size >= 6) downloads.delete(downloads.keys().next().value);
    const key = token();
    downloads.set(key, { value, expires: Date.now() + 60_000 });
    return send(response, 200, { download: `/api/download?ticket=${key}` });
  }

  async function mutate(operation) {
    if (mutating || jobs.busy()) throw new AtlasError("Another operation is in progress. Retry when it finishes.", 409);
    mutating = true;
    try { return await operation(); } finally { mutating = false; }
  }

  const server = createServer(async (request, response) => {
    response.setHeader("Cache-Control", "no-store");
    response.setHeader("Content-Security-Policy", csp);
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.setHeader("X-Frame-Options", "DENY");
    response.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
    response.setHeader("Referrer-Policy", "no-referrer");
    if (!boundHost(request, server)) return send(response, 403, { error: "Use the Studio loopback address from its launcher." });
    try {
      const url = new URL(request.url, origin);
      if (url.origin !== origin) return send(response, 403, { error: "Invalid Studio request origin." });
      const route = url.pathname;
      if (route === "/open" && request.method === "GET") {
        if (used || expires < Date.now() || !safeEqual(url.searchParams.get("grant"), grant)) throw new AtlasError("Launch Studio again to open a fresh session.", 401);
        used = true;
        return response.writeHead(303, { Location: "/", "Set-Cookie": `${cookie}=${session}; HttpOnly; SameSite=Strict; Path=/` }).end();
      }
      if (!hasCookie(request, cookie, session)) {
        if (route.startsWith("/api/")) return send(response, 401, { error: "Open Studio using its launcher." });
        return response.writeHead(401, { "Content-Type": "text/plain; charset=utf-8" }).end("Open MLN Content Studio using its launcher.");
      }
      if (request.method === "GET" || request.method === "HEAD") {
        if (route === "/favicon.ico") {
          const fav = await regularFile(root, "public/favicon.ico").catch(() => null);
          if (fav) return await serveFile(request, response, fav, 200, "image/x-icon");
          return response.writeHead(204).end();
        }
        if (staticFiles.has(route)) return await serveFile(request, response, path.join(frontend, staticFiles.get(route)));
        if (route === "/api/draft") return send(response, 200, await drafts.get());
        if (route === "/api/drafts/checkpoints") return send(response, 200, await drafts.listCheckpoints());
        if (route === "/api/draft/validation") {
          const [workspace, approved] = await Promise.all([drafts.get(), drafts.approved()]);
          const draftErrors = validateContent(projection(workspace, true));
          const approvedErrors = validateContent(approved);
          return send(response, 200, {
            draftValid: draftErrors.length === 0,
            draftErrors: draftErrors.slice(0, 100),
            approvedValid: approvedErrors.length === 0,
            approvedErrors: approvedErrors.slice(0, 100),
          });
        }
        if (route === "/api/jobs") return send(response, 200, await jobs.list());
        if (route === "/api/config") return send(response, 200, await config.read());
        if (route === "/api/releases") return send(response, 200, await publishing.list());
        if (route === "/api/release-readiness") return send(response, 200, await publishing.readiness());
        if (route === "/api/operator-readiness") return send(response, 200, await releaseReadiness.evaluate());
        if (route === "/api/local-readiness") return send(response, 200, await operations.localReadiness());
        if (route === "/api/history") return send(response, 200, await operations.history());
        if (route === "/api/commands") return send(response, 200, operations.available);
        if (route === "/api/sync") return send(response, 200, await sync.status());
        if (route === "/api/backups") return send(response, 200, await backup.list());
        if (route === "/api/archive") {
          const name = url.searchParams.get("name");
          if (!/^[a-z0-9._-]+$/i.test(name || "") || !(await backup.list()).some((item) => item.name === name)) {
            throw new AtlasError("This archive is unavailable.", 404);
          }
          const file = await regularFile(path.join(state, "backups"), name);
          return await serveFile(request, response, file, 200, "application/octet-stream", { "Content-Disposition": `attachment; filename="${name}"` });
        }
        if (route === "/api/download" && request.method === "GET") {
          const key = url.searchParams.get("ticket");
          const entry = downloads.get(key);
          downloads.delete(key);
          if (!entry || entry.expires <= Date.now()) throw new AtlasError("Generate the download again to get a fresh link.", 404);
          return download(response, entry.value);
        }
        if (route === "/api/schedules") return send(response, 200, await schedules.list());
        if (route === "/api/preview") return send(response, 200, { url: publishing.openPreview(url.searchParams.get("path") || "/") });
        if (route === "/api/library") {
          const workspace = await drafts.get();
          const approved = await readJson(path.join(root, contentPath));
          return send(response, 200, { managed: await media.list(workspace.content, workspace.base, approved), existing: await media.listPublic(workspace.content) });
        }
        if (route === "/api/media-file") {
          const id = url.searchParams.get("id");
          const src = url.searchParams.get("src");
          const file = id ? await media.lookup(id, url.searchParams.get("variant") || "web") : await media.lookupPublic(src);
          if (!file) throw new AtlasError("Media file is unavailable.", 404);
          return await serveFile(request, response, file.path, 200, file.type, file.type === "application/pdf" ? { "Content-Disposition": "attachment" } : {});
        }
        if (route === "/api/media-lifecycle/audit") return send(response, 200, await mediaLifecycle.audit());
        if (route === "/api/media-lifecycle/batches") return send(response, 200, await mediaLifecycle.listBatches());
        if (route === "/api/production-bridge") return send(response, 200, await productionBridge.getStatus());
        if (route === "/api/docs") {
          const name = documentation.get(url.searchParams.get("id"));
          if (!name) throw new AtlasError("Document not found.", 404);
          const file = await regularFile(root, `docs/atlas/${name}`);
          return send(response, 200, { name, text: await readFile(file, "utf8") });
        }
        return send(response, 404, { error: "That Studio address is unavailable." });
      }
      if (
        request.method !== "POST" ||
        request.headers.origin !== origin ||
        request.headers["sec-fetch-site"] === "cross-site"
      ) {
        throw new AtlasError("Studio mutations require the active Studio page.", 403);
      }
      const input = await body(request, route === "/api/media" ? 35_000_000 : 4_500_000);
      if (route === "/api/jobs/cancel") return send(response, 200, jobs.cancel(input.id));
      if (route === "/api/jobs") return send(response, 202, await mutate(() => operations.invoke(input.operation, input.args ?? {}, jobs)));
      if (route === "/api/draft") return send(response, 200, await mutate(() => drafts.save(input)));
      if (route === "/api/drafts/reconcile") return send(response, 200, await mutate(() => drafts.reconcile(input)));
      if (route === "/api/drafts/import") {
        if (input.confirmation !== "RESTORE DRAFT") throw new AtlasError("Enter RESTORE DRAFT to import a recovery file.");
        return send(response, 200, await mutate(() => drafts.importDraft(input.workspace, input.revision)));
      }
      if (route === "/api/drafts/restore") return send(response, 200, await mutate(() => drafts.restoreCheckpoint(input.slot, input.revision, input.confirmation)));
      if (route === "/api/config") return send(response, 200, await mutate(() => config.write(input)));
      if (route === "/api/schedules") return send(response, 200, await mutate(() => schedules.add(input)));
      if (route === "/api/schedules/cancel") return send(response, 200, await mutate(() => schedules.cancel(input)));
      if (route === "/api/media") return send(response, 201, await mutate(() => media.upload(input, input.existingId)));
      if (route === "/api/media/update") {
        return send(response, 200, await mutate(async () => media.update(input.id, input, (await drafts.get()).content)));
      }
      if (route === "/api/media/remove") {
        return send(response, 200, await mutate(async () => {
          const workspace = await drafts.get();
          const approved = await readJson(path.join(root, contentPath));
          return media.remove(input.id, input.confirmation, workspace.content, workspace.base, approved);
        }));
      }
      if (route === "/api/media-lifecycle/quarantine") {
        return send(response, 200, await mutate(() => mediaLifecycle.quarantine(input)));
      }
      if (route === "/api/media-lifecycle/restore") {
        return send(response, 200, await mutate(() => mediaLifecycle.restore(input)));
      }
      if (route === "/api/production-bridge/candidate") {
        return send(response, 201, await mutate(() => productionBridge.prepareCandidate({ mode: input.mode })));
      }
      if (route === "/api/production-bridge/verify-candidate") {
        return send(response, 200, await mutate(() => productionBridge.verifyCandidate(input.candidateId)));
      }
      if (route === "/api/production-bridge/simulate-deploy") {
        return send(response, 200, await mutate(() => productionBridge.simulateDeploy(input)));
      }
      if (route === "/api/production-bridge/simulate-staging") {
        return send(response, 200, await mutate(() => productionBridge.simulateStaging(input)));
      }
      if (route === "/api/production-bridge/rollback-staging") {
        return send(response, 200, await mutate(() => productionBridge.rollbackStaging(input)));
      }
      if (route === "/api/production-bridge/reconcile-staging") {
        return send(response, 200, await mutate(() => productionBridge.reconcileStaging(input)));
      }
      if (route === "/api/production-bridge/simulate-rollback") {
        return send(response, 200, await mutate(() => productionBridge.simulateRollback(input)));
      }
      if (route === "/api/campaign") return send(response, 200, { url: campaignUrl(input) });
      if (route === "/api/marketing") {
        const [workspace, settings] = await Promise.all([drafts.get(), config.read()]);
        return exportAsset(response, await marketingAsset({ ...input, content: workspace.base, root, media, origin: settings.siteOrigin }), url.searchParams.get("download") === "ticket");
      }
      if (route === "/api/report") {
        const { generateReport } = await import("./reporting.mjs");
        const [diagnostics, operationLog, releases, backups, synchronization, workspace, health] = await Promise.all([
          sourceDiagnostics(root), jobs.list(), publishing.list(), backup.list(), sync.status(), drafts.get(), inspectExport(path.join(root, "out")).catch(() => null),
        ]);
        return exportAsset(response, await generateReport({ kind: input.kind, root, diagnostics, outcomes: operationLog.outcomes, releases,
          backup: backups, synchronization, freshness: freshness(workspace.base), health }), url.searchParams.get("download") === "ticket");
      }
      return send(response, 404, { error: "Unknown Studio action." });
    } catch (error) {
      if (!response.headersSent) send(response, error.status || (error.code === "ENOENT" ? 404 : 400), { error: cleanLog(error.message).slice(0, 6000) });
      else response.destroy();
    }
  });
  server.headersTimeout = 12_000;
  server.requestTimeout = 90_000;
  try { origin = await listen(server, port); } catch (error) { await releaseLock(); throw error; }
  const timer = setInterval(async () => {
    if (mutating || jobs.busy()) return;
    const due = (await schedules.list().catch(() => [])).some((item) => item.state === "running" ||
      (item.state === "scheduled" && Date.parse(item.when) <= Date.now()));
    if (due && !mutating && !jobs.busy()) operations.invoke("run-schedules", {}, jobs);
  }, 30_000);
  timer.unref();

  return {
    origin,
    loginUrl: `${origin}/open?grant=${grant}`,
    async close() {
      if (stopped) return;
      stopped = true;
      clearInterval(timer);
      await jobs.wait();
      await publishing.stopPreview();
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
      await releaseLock();
    },
  };
}

function openBrowser(url) {
  const opener = process.platform === "win32" ? ["rundll32.exe", ["url.dll,FileProtocolHandler", url]] :
    process.platform === "darwin" ? ["open", [url]] : ["xdg-open", [url]];
  const child = spawn(opener[0], opener[1], { windowsHide: true, stdio: "ignore", detached: true });
  child.on("error", () => { console.error("Open the Studio link above in your browser."); });
  child.unref();
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const rawPort = process.env.MLN_STUDIO_PORT?.trim();
    const port = rawPort ? Number(rawPort) : 0;
    if (rawPort && (!Number.isInteger(port) || port < 0 || port > 65535)) {
      throw new AtlasError("MLN_STUDIO_PORT must be an integer between 0 and 65535.", 400);
    }
    const studio = await startStudio({ port });
    console.log(`MLN Content Studio\nOpen this one-time link within 10 minutes: ${studio.loginUrl}`);
    if (process.argv.includes("--open")) openBrowser(studio.loginUrl);
    for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, async () => { await studio.close(); });
  } catch (error) {
    if (error?.code === "EADDRINUSE") {
      console.error(`Port ${process.env.MLN_STUDIO_PORT || "selected"} on 127.0.0.1 is already in use. Close the conflicting program or unset MLN_STUDIO_PORT.`);
    } else if (error?.status === 409) {
      console.error(`${cleanLog(error.message)} Close the other Content Studio window before starting a new session.`);
    } else {
      console.error(cleanLog(error.message));
    }
    process.exitCode = 1;
  }
}
