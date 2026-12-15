# MLN Technical Administrator Manual

**Audience:** Corporate IT / Technical Administrator  
**Scope:** Installation, diagnostics, verification, backup/restore, Ed25519 key custody, media lifecycle administration, and pre-launch release bridge operations.  
**Prerequisites Legend:**
- `[LOCAL]` — Runs offline on the workstation without admin rights or network.
- `[ADMIN]` — Requires Windows Administrator privileges.
- `[NET]` — Requires internet access (e.g., `npm ci` against npm registry).
- `[OWNER]` — Requires explicit written Executive Owner authorization before execution.

---

## 1. Workstation Prerequisites & Installation (`[ADMIN]` `[NET]`)
- Required: **Windows 10/11 (64-bit)**, **Node.js 24 LTS** (verified on `v24.15.0`), optional **FFmpeg** (required for MP4 video re-encoding and full video tests), optional **Git 2.40+** (not required for non-Git restored workstations).
- Full step-by-step setup: [WORKSTATION_INSTALLATION.md](./WORKSTATION_INSTALLATION.md).
- Install dependencies strictly from lockfile:
  ```powershell
  npm ci
  ```
  Never run `npm install` or `npm audit fix --force` on a production/corporate workstation.

## 2. Workstation Health Diagnostics (`[LOCAL]`)
Run the non-destructive workstation doctor before troubleshooting or after any OS/tool update:
```powershell
node studio/workstation.mjs doctor
```
Verify key fields:
- `node`: `v24.x`
- `approvedValid`: `true`
- `ledgerHealthy`: `true`
- `holdingMode`: `true` *(unless owner explicitly authorized production)*
- `productionEnabled`: `false` *(unless owner explicitly authorized production)*
- `studioLockHeld`: `false` *(when Studio is stopped)*
- `ffmpegConfigured`: `true` *(when `ATLAS_FFMPEG` or `ffmpeg` on PATH is configured)*

## 3. Starting Studio & Optional Port Override (`[LOCAL]`)
- Standard non-technical launch: double-click `Launch Content Studio.cmd` or run `npm run studio`.
- Optional validated port override (when default port is busy):
  ```powershell
  $env:MLN_STUDIO_PORT = "4321"
  node studio/server.mjs --open
  ```
- Optional isolated state directory override (for drills/testing only):
  ```powershell
  $env:MLN_ATLAS_STATE = "C:\Temp\mln-drill-state"
  ```

## 4. Content Validation & Static Preview Export (`[LOCAL]`)
- Validate approved content schema only:
  ```powershell
  npm run validate:content
  ```
- Build static preview export (`out/`):
  ```powershell
  npm run build:preview
  ```
- Inspect static export counts and chunk sizes:
  ```powershell
  npm run inspect:export -- --preview
  ```
- Serve static export locally with production-equivalent headers (`_headers`):
  ```powershell
  npm run start:headers
  ```

## 5. Full Engineering Verification Suite (`[LOCAL]`)
Run after any code, dependency, or major content update (configure `ATLAS_TEST_FFMPEG` so zero tests skip):
```powershell
$env:ATLAS_TEST_FFMPEG = "<path-to-ffmpeg.exe>"
npm run lint
npm run typecheck
npm test
npm run verify:release -- --preview
npm run verify:budgets
npm run verify:http
npm run verify:hero-video
npm run verify:browser
npm run verify:studio-browser
```

## 6. Dependency & Supply-Chain Health (`[NET]` `[LOCAL]`)
```powershell
npm audit --omit=dev
npm audit
npm ls --depth=0
```
Expected baseline: `0 vulnerabilities`, `runtimeDeps=3` (`next`, `react`, `react-dom`). Do not add new runtime dependencies without architectural review.

## 7. Encrypted Backup Creation & Verification (`[LOCAL]`)
- Works on both Git and non-Git restored workstations (`LEG-026-01`).
- Use **Advanced tools → Backups & restore** in Studio, or run recovery/backup tooling via `npm run studio:recovery`.
- **Important Scope Boundaries:**
  - Included: source files, `public/`, `src/content/approved.json`, `.atlas/draft-checkpoints`, `.atlas/media`, `.atlas/schedules`, `.atlas/releases`, `.atlas/draft-git`, `.atlas/production` (excluding `keys/`).
  - **Excluded by design:** `.atlas/production/keys/` (Ed25519 private signing key — `SEC-01`) and `.atlas/trash/` (quarantined media).
- Always store the backup passphrase separately from the `.atlas` backup archive. See [BACKUP_AND_RETENTION_POLICY.md](./BACKUP_AND_RETENTION_POLICY.md).

## 8. Disaster Recovery & Workstation Restoration (`[LOCAL]` `[NET]`)
- Follow [BUSINESS_CONTINUITY_PLAN.md](./BUSINESS_CONTINUITY_PLAN.md) step-by-step.
- After restoring onto a new workstation, `attestationKeyInitialized` will be `false` (expected because private keys are never exported). Prepare a fresh candidate to initialize a new workstation keypair.

## 9. Ed25519 Release-Attestation Key Custody & Windows NTFS Hardening (`[ADMIN]` `[OWNER]`)
- Full lifecycle and rotation guide: [SIGNING_KEY_CUSTODY.md](./SIGNING_KEY_CUSTODY.md).
- Because Node.js `0o600` inherits parent Windows NTFS ACLs (`SYSTEM`, `Administrators`, `<User>`), harden `.atlas/production/keys/` on shared Windows machines with BitLocker + explicit `icacls`:
  ```powershell
  icacls "<MLN_ATLAS_STATE>\production\keys" /inheritance:r /grant:r "$env:USERNAME:(OI)(CI)F" "SYSTEM:(OI)(CI)F"
  ```
- After any key rotation, previously signed candidates intentionally fail closed (`status: "key_mismatch"`) and must be re-prepared under the new key.

## 10. Media Lifecycle Audit & Safe Quarantine (`[LOCAL]` `[OWNER]`)
- Run read-only media audit:
  ```powershell
  npm run studio:media-audit
  ```
- Never manually delete files from `public/` without auditing references first.
- Quarantine only explicitly confirmed orphans via **Advanced tools → Media cleanup & recovery**.
- Permanent deletion of quarantined items requires written Executive Owner approval per [QUARANTINE_DISPOSAL_SOP.md](./QUARANTINE_DISPOSAL_SOP.md).

## 11. Performance Budget Monitoring (`[LOCAL]`)
- Run `npm run verify:budgets` after adding images or videos.
- Current ceilings: `runtimeDeps <= 3`, `jsGzip <= 250,000 B`, `cssGzip <= 45,000 B`, `images <= 4,194,304 B` (`4 MiB`), `videos <= 30,000,000 B`.
- **Alert:** Aggregate images are currently at `4,035,025 / 4,194,304 B` (`96.2%`, `3.8%` remaining). See [MEDIA_PREPARATION_GUIDE.md](./MEDIA_PREPARATION_GUIDE.md) before approving new large imagery. Never raise budgets unilaterally (`[OWNER]`).

## 12. Scheduled Updates Runner (`[LOCAL]`)
- To process due scheduled local updates:
  ```powershell
  npm run studio:schedule
  ```

## 13. Pre-Launch Holding Mode & Release Candidates (`[LOCAL]`)
- Pre-Launch Holding Mode keeps `productionEnabled: false` and blocks live Cloudflare adapter calls (`403` fail-closed).
- Offline immutable release candidates can still be prepared, attested, and simulated locally via **Advanced tools → Release readiness**.

## 14. Future Production Activation (`[OWNER]` `[NET]` — CURRENTLY BLOCKED)
Do **not** execute until the Executive Owner signs off on:
1. Official company content approval.
2. Approved HTTPS `.com` origin (`NEXT_PUBLIC_SITE_URL`).
3. Cloudflare Pages project & scoped API token.
4. Release build verification:
   ```powershell
   $env:NEXT_PUBLIC_SITE_URL = "https://<approved-domain>.com"
   npm run build:release
   npm run verify:release
   ```

## 15. Lock Contention & Stale Process Recovery (`[LOCAL]`)
- Studio enforces a single-instance lock (`operation.lock` / Studio lock). Dead-PID locks self-recover; truncated or corrupt lock files fail closed safely. See Runbook #2 and #11 in [INCIDENT_RESPONSE_RUNBOOKS.md](./INCIDENT_RESPONSE_RUNBOOKS.md).

## 16. Keeping Sensitive Data Out of Git (`[LOCAL]`)
- Never commit `.atlas/`, `out/`, `.next/`, `.env*`, backup archives, passphrases, or signing keys.
- Verify `git status` and `git diff --cached --name-only` before any repository operation.

## 17. Upgrading Node.js or Dependencies (`[ADMIN]` `[NET]` `[OWNER]`)
- Test all Node.js or package upgrades in an isolated copy/worktree first and pass the complete Section 5 verification suite before updating the corporate workstation.

## 18. Escalation & Incident Handling
- For any failure, follow the exact matching runbook in [INCIDENT_RESPONSE_RUNBOOKS.md](./INCIDENT_RESPONSE_RUNBOOKS.md) before attempting ad-hoc repairs.
