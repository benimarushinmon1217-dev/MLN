import path from "node:path";
import { AtlasError, buildEnv, command, contentPath, git, npm, readJson } from "./core.mjs";
import { projection } from "./drafts.mjs";
import { inspectReferences } from "../src/content/schema.mjs";
import { assertContent, assertExport, freshness, inspectExport, sourceDiagnostics } from "./health.mjs";

export function commands({ root, state, drafts, config, media, publishing, sync, backup, schedules }) {
  async function runScript(args, hooks, siteOrigin) {
    await npm(root, args, { ...hooks, env: buildEnv(siteOrigin), timeout: 420_000 });
    return { command: `npm ${args.join(" ")}` };
  }

  const commandList = {
    "git-status": { label: "Repository status", run: () => sourceDiagnostics(root) },
    lint: { label: "Run ESLint", run: (args, hooks, origin) => runScript(["run", "lint"], hooks, origin) },
    types: { label: "Check TypeScript", run: (args, hooks, origin) => runScript(["run", "typecheck"], hooks, origin) },
    tests: { label: "Run tests", run: (args, hooks, origin) => runScript(["test"], hooks, origin) },
    build: { label: "Build approved source export", run: async (args, hooks) => {
      // Read the approved source through the isolated build route so root dotenv files stay out.
      const result = await publishing.preview({ mode: "approved" }, hooks);
      return { ...result, isolated: true };
    } },
    "export-health": { label: "Inspect the current static export", run: (args, hooks, origin) =>
      assertExport(path.join(root, "out"), { origin: origin === "https://example.invalid" ? undefined : origin }) },
    validate: { label: "Validate draft content and media", run: async () => {
      const candidate = projection(await drafts.get(), true);
      const result = assertContent(candidate);
      const files = await media.referencedFiles(candidate);
      return { ...result, managedFiles: files.length, freshness: freshness(candidate) };
    } },
    references: { label: "Inspect content and media dependencies", run: async () => ({
      references: inspectReferences((await drafts.get()).content),
    }) },
    "draft-preview": { label: "Build private draft preview", run: (args, hooks) => publishing.preview({ mode: "draft" }, hooks) },
    "approved-preview": { label: "Build approved static preview", run: (args, hooks) => publishing.preview({ mode: "approved" }, hooks) },
    "close-preview": { label: "Close private preview", run: async () => { await publishing.stopPreview(); return { closed: true }; } },
    "prepare-release": { label: "Validate and build proposed release", run: (args, hooks) => publishing.prepare(args, hooks) },
    "approve-release": { label: "Record approved Git revision", run: (args, hooks) => publishing.approve(args, hooks), cancelable: false },
    deploy: { label: "Send approved Git revision", run: (args, hooks) => publishing.deploy(args, hooks), cancelable: false },
    "observe-release": { label: "Check remote build and live routes", run: (args) => publishing.observe(args), cancelable: false },
    "check-drafts": { label: "Check private draft remote", run: (args, hooks) => sync.checkRemote(hooks) },
    "sync-drafts": { label: "Synchronize encrypted draft", run: (args, hooks) => sync.sync(args, hooks), cancelable: false },
    "run-schedules": { label: "Run authorized schedules that are due", run: (args, hooks) => schedules.tick(hooks), cancelable: false },
    "create-backup": { label: "Create verified backup or handover", run: async (args) => backup.create({ ...args,
      destination: args.useConfiguredDestination ? (await config.read()).backupDestination : undefined }), cancelable: false },
    "verify-backup": { label: "Verify archive integrity", run: (args) => backup.verify(args), cancelable: false },
    "restore-backup": { label: "Restore to a new workspace", run: (args) => backup.restore(args), cancelable: false },
    "prune-backups": { label: "Apply local backup retention", run: (args) => backup.prune(args), cancelable: false },
    "dependency-audit": { label: "Check npm advisories", run: (args, hooks, origin) => runScript(["audit", "--audit-level=high"], hooks, origin) },
    "dependency-freshness": { label: "Check for dependency updates", run: async (args, hooks, origin) => {
      const { stdout } = await npm(root, ["outdated", "--json"], { ...hooks, env: buildEnv(origin), allow: [0, 1] });
      return JSON.parse(stdout || "{}");
    } },
    "browser-audit": { label: "Measure the public build in Chromium", run: async (args, hooks) => {
      const output = path.join(state, "browser-diagnostics");
      await command(process.execPath, [path.join(root, "scripts/atlas-browser.mjs"), path.join(root, "out"), output], { ...hooks, cwd: root, timeout: 360_000 });
      const captures = await readJson(path.join(output, "browser-results.json"));
      return { captures: captures.length, findings: captures.filter((entry) => entry.violations.length || entry.errors.length).length,
        measurements: captures.filter((item) => item.route === "/") };
    } },
    "public-diagnostics": { label: "Check available public HTTPS and domain evidence", run: async (args, hooks, origin) => {
      const { diagnosePublicSite } = await import("./diagnostics.mjs");
      const health = await inspectExport(path.join(root, "out")).catch(() => null);
      return diagnosePublicSite({ origin, externalLinks: health?.externalLinks ?? [], signal: hooks.signal });
    } },
  };

  const detached = new Set(["git-status", "lint", "types", "tests", "build", "export-health", "validate", "references", "dependency-audit",
    "dependency-freshness", "browser-audit", "public-diagnostics"]);

  return {
    available: Object.entries(commandList).filter(([id]) => detached.has(id)).map(([id, operation]) => ({ id, label: operation.label })),
    invoke(operation, args, jobs) {
      if (!Object.hasOwn(commandList, operation)) throw new AtlasError("Unknown Studio operation.", 404);
      const job = commandList[operation];
      return jobs.start(operation, async (hooks) => job.run(args, hooks, (await config.read()).siteOrigin), { cancelable: job.cancelable });
    },
    async history() {
      const { stdout } = await git(root, ["log", "-n", "30", "--format=%H%x00%aI%x00%s", "--", contentPath, "public/media"]);
      return stdout.trim().split("\n").filter(Boolean).map((line) => {
        const [revision, date, subject] = line.split("\0");
        return { revision, date, subject };
      });
    },
  };
}
