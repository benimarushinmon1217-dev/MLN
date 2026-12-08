import { spawnSync } from "node:child_process";
import { readdirSync, statSync } from "node:fs";
import { smokeRelease } from "./smoke-release.mjs";

const npm = process.env.npm_execpath;
if (!npm) {
  console.error("Run this check using npm run verify:release.");
  process.exit(1);
}

const env = {
  ...process.env,
  NEXT_PUBLIC_SITE_URL: "https://mln.example",
  NEXT_PUBLIC_SUPABASE_URL: "",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "",
  SUPABASE_SECRET_KEY: "",
  MLN_PUBLIC_CMS_ENABLED: "false",
  VERCEL: "",
  VERCEL_ENV: "",
  VERCEL_URL: "",
  VERCEL_BRANCH_URL: "",
};

function run(command, args, allowed = [0]) {
  const result = spawnSync(command, args, { env, stdio: "inherit" });
  if (!allowed.includes(result.status)) {
    throw new Error(`${command === process.execPath ? "npm" : command} ${args.slice(command === process.execPath ? 1 : 0).join(" ")} failed (${result.status ?? result.error?.code ?? result.signal}).`);
  }
  return result.status;
}

try {
  run("git", ["diff", "--check"]);
  run("git", ["diff", "--cached", "--check"]);
  const secretPattern = "BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY|sb_secret_[A-Za-z0-9_-]{25,}|gh[pousr]_[A-Za-z0-9]{32,}";
  if (run("git", ["grep", "-IlE", secretPattern, "--", ".", ":(exclude).env.example"], [0, 1]) === 0) {
    throw new Error("Potential credentials found in the tracked paths above. Inspect them privately.");
  }
  const migrations = readdirSync("supabase/migrations").filter((file) => file.endsWith(".sql"));
  const versions = new Set();
  for (const file of migrations) {
    const version = /^(\d{14})_[a-z0-9_]+\.sql$/.exec(file)?.[1];
    if (!version || versions.has(version) || statSync(`supabase/migrations/${file}`).size === 0) {
      throw new Error(`Invalid, duplicate or empty migration: ${file}`);
    }
    versions.add(version);
  }
  if (!versions.size) throw new Error("No local migrations found.");
  console.log(`Checked ${versions.size} migration filenames and file sizes. Database execution is a separate check.`);
  run(process.execPath, [npm, "run", "lint"]);
  run(process.execPath, [npm, "exec", "--", "next", "typegen"]);
  run(process.execPath, [npm, "exec", "--", "tsc", "--noEmit"]);
  run(process.execPath, [npm, "test"]);
  run(process.execPath, [npm, "run", "build"]);
  await smokeRelease(env);
  run(process.execPath, [npm, "audit", "--audit-level=high"]);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
