import path from "node:path";
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import { fileURLToPath } from "node:url";
import { createBackupService } from "./backup.mjs";

const help = `Atlas recovery

  node studio/recovery.mjs list [absolute-archive-directory]
  node studio/recovery.mjs backup [absolute-independent-copy-directory]
  node studio/recovery.mjs handover [absolute-independent-copy-directory]
  node studio/recovery.mjs verify <archive-path>
  node studio/recovery.mjs restore <archive-path> <absolute-new-workspace>

Run backup and handover from the project checkout. To verify or restore without
the checkout, use the reader scripts from a trusted handover in another folder.
The encrypted backup passphrase is requested interactively.`;

function ask(question, secret = false) {
  if (!process.stdin.isTTY) throw new Error("Run recovery in an interactive terminal.");
  const silent = new Writable({ write: (_chunk, _encoding, done) => done() });
  const terminal = createInterface({
    input: process.stdin,
    output: secret ? silent : process.stderr,
    terminal: true,
  });
  return new Promise((resolve, reject) => {
    let answered = false;
    terminal.once("close", () => {
      if (!answered) reject(new Error("Recovery was cancelled."));
    });
    terminal.once("SIGINT", () => terminal.close());
    if (secret) process.stderr.write(question);
    terminal.question(secret ? "" : question, (response) => {
      answered = true;
      if (secret) process.stderr.write("\n");
      terminal.close();
      resolve(response);
    });
  });
}

async function run([action, first, second, ...extra]) {
  if (!action || action === "--help" || action === "-h") {
    console.log(help);
    return;
  }
  if (extra.length) throw new Error("Too many recovery arguments. Run with --help.");
  const root = fileURLToPath(new URL("../", import.meta.url));
  const options = { root, state: process.env.MLN_ATLAS_STATE };
  if (action === "list") {
    if (second || (first && !path.isAbsolute(first))) throw new Error("Use an absolute archive directory.");
    return createBackupService({ ...options, archiveDirectory: first }).list();
  }
  if (action === "backup" || action === "handover") {
    if (second) throw new Error("Use one independent copy directory.");
    const password = action === "backup" ? await ask("New backup passphrase: ", true) : undefined;
    if (password !== undefined && password !== await ask("Repeat passphrase: ", true)) {
      throw new Error("The passphrases did not match.");
    }
    return createBackupService(options).create({ kind: action, password, destination: first });
  }
  if (!["verify", "restore"].includes(action) || !first || (action === "restore" ? !second : second)) {
    throw new Error("Invalid recovery arguments. Run with --help.");
  }
  const archive = path.resolve(first);
  const service = createBackupService({ ...options, archiveDirectory: path.dirname(archive) });
  const name = path.basename(archive);
  const password = name.endsWith(".atlas") ? await ask("Backup passphrase: ", true) : undefined;
  if (action === "verify") return service.verify({ name, password });
  const confirmation = await ask("Type RESTORE to create the new workspace: ");
  return service.restore({ name, password, destination: second, confirmation });
}

try {
  const result = await run(process.argv.slice(2));
  if (result !== undefined) console.log(JSON.stringify(result, null, 2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
