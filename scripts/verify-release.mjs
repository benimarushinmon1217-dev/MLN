import { spawnSync } from "node:child_process";

const npm = process.env.npm_execpath;
if (!npm) throw new Error("Run this check with npm run verify:release.");

const build = process.argv.includes("--preview") ? "build:preview" : "build";
for (const args of [["run", "lint"], ["test"], ["run", build], ["run", "typecheck"], ["run", "verify:budgets"], ["run", "verify:http"]]) {
  const result = spawnSync(process.execPath, [npm, ...args], { stdio: "inherit", windowsHide: true });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    console.error(`npm ${args.join(" ")} failed (${result.status ?? result.signal}).`);
    process.exit(result.status || 1);
  }
}
