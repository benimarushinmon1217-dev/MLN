import { realpath } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { privateState } from "./core.mjs";
import { createMediaLifecycle } from "./media-lifecycle.mjs";

const defaultRoot = fileURLToPath(new URL("../", import.meta.url));

function parseArgs(argv) {
  const options = { json: false, root: defaultRoot, state: process.env.MLN_ATLAS_STATE };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--json") options.json = true;
    else if (arg === "--root" && argv[i + 1]) options.root = path.resolve(argv[++i]);
    else if (arg === "--state" && argv[i + 1]) options.state = path.resolve(argv[++i]);
    else if (arg === "--help" || arg === "-h") {
      console.log("Usage: node studio/media-audit-cli.mjs [--json] [--root <dir>] [--state <dir>]\n\nPerforms a read-only dry-run audit of public/media/ references.");
      process.exit(0);
    } else {
      throw new Error(`Unsupported argument: ${arg}`);
    }
  }
  return options;
}

const formatBytes = (n) => `${n.toLocaleString("en-US")} B (${(n / (1024 * 1024)).toFixed(2)} MiB)`;

export async function runMediaAuditCli(argv = process.argv.slice(2)) {
  const options = parseArgs(argv);
  const root = await realpath(options.root);
  const state = await privateState(root, options.state);
  const lifecycle = createMediaLifecycle({ root, state });
  const report = await lifecycle.audit();

  if (options.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log("ATLAS Media Lifecycle Audit (dry run — read-only, no files moved or deleted)");
    console.log(`Audit ID: ${report.auditId} | Timestamp: ${report.auditedAt}`);
    console.log(`Total files: ${report.counts.total} (${formatBytes(report.bytes.total)})`);
    console.log(`  Referenced: ${report.counts.referenced} (${formatBytes(report.bytes.referenced)})`);
    console.log(`  Protected:  ${report.counts.protected} (${formatBytes(report.bytes.protected)})`);
    console.log(`  Orphan:     ${report.counts.orphan} (${formatBytes(report.bytes.orphan)})`);
    console.log(`  Unknown:    ${report.counts.unknown} (${formatBytes(report.bytes.unknown)})`);
    const orphans = report.items.filter((i) => i.classification === "orphan");
    if (orphans.length) {
      console.log("\nOrphan candidates (eligible for recoverable quarantine in Studio):");
      for (const item of orphans) console.log(`  - ${item.path} (${item.bytes} B)`);
    } else {
      console.log("\nNo orphan candidates found.");
    }
    if (report.warnings.length) {
      console.log("\nWarnings:");
      for (const w of report.warnings) console.log(`  - ${w}`);
    }
    if (report.blockingErrors.length) {
      console.log("\nBlocking conditions (fail-closed — quarantine disabled):");
      for (const b of report.blockingErrors) console.log(`  - [${b.source}] ${b.path}: ${b.message}`);
    }
    console.log("\nNote: Quarantining moves selected orphans to private .atlas/trash/ storage for recovery; quarantined files continue to occupy disk space until manually removed.");
  }

  return report.blockingErrors.length > 0 ? 2 : 0;
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  process.exitCode = await runMediaAuditCli();
}
