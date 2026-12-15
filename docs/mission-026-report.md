# MLN MISSION 026 REPORT — WORKSTATION PORTABILITY & OPERATIONAL INDEPENDENCE

**Campaign:** LEGACY (Operational Sustainability & Knowledge Transfer)
**Mission:** `026`
**Tracking Issue:** `benimarushinmon1217-dev/MLN#34`
**Branch / Worktree:** `codex/legacy-026` (`D:\Ramoel\PORTFOLIO\MLN-legacy-026`)
**Base Authoritative `origin/main`:** `1a48e338fb8c77b9df0aaac8c1f6550064207e89` (PR `#33`, VELOCITY closeout)
**Date:** `2026-12-15`
**Execution Status:** **COMPLETED LOCALLY — READY FOR MISSION 026 INTEGRATION**

---

## 1. Portability Audit & Confirmed Defects Resolved
- **`LEG-026-01` (Critical Continuity Defect — `studio/backup.mjs`):** Clean-room testing proved `sourceFiles()` called `git ls-files` unconditionally, causing encrypted backup creation to crash (`fatal: not a git repository`) on any workstation restored from a handover/backup archive (which excludes `.git`). Added an allowlisted recursive filesystem fallback (`walkWorkspaceFiles()`) preserving `allowed()`, `regularPath()`, symlink rejection, and secret exclusions when `.git` or `git` is absent.
- **`LEG-026-02` (Launcher Usability & Safety — `Launch Content Studio.cmd`, `studio/server.mjs`):** Upgraded the 5-line batch file to verify Node.js presence, Node `>= 24`, installed `node_modules`, and runtime files without admin rights, execution-policy bypass, or silent installs; added safe `%~dp0` quoting for paths with spaces and friendly exit guidance. Added validated `MLN_STUDIO_PORT` handling and clear operator messages for `EADDRINUSE` and `409` lock contention in `studio/server.mjs`.
- **`LEG-026-03` (FFmpeg Discovery & Operator Docs — `studio/media-video.mjs`, `docs/atlas/EVERYDAY_MANUAL.md`):** Aligned `media-video.mjs` FFmpeg lookup (`ATLAS_FFMPEG || ATLAS_TEST_FFMPEG || 'ffmpeg'`) with `workstation.mjs`, removed the hardcoded developer path (`D:\Ramoel\PORTFOLIO\MLN`) from `docs/atlas/EVERYDAY_MANUAL.md`, and corrected its accepted upload list (`JPEG, PNG, WebP, MP4, PDF`).

---

## 2. Clean-Room Installation Rehearsal (Same-Host Windows 11, Path With Spaces, Non-Git)
- **Target Path:** Temporary directory outside developer workspace containing spaces (`...\MLN Clean Install With Spaces`), restored from a sanitized handover archive (`0` `node_modules`, `0` `.git`, `0` `.atlas`, `0` `out/`).
- **Measured Results:**
  - Missing `node_modules` cleanly detected without silent install (`PASS`).
  - `npm ci`: **`36.75s`** (`36,751ms`, `exit 0`).
  - `workstation.mjs doctor` with missing FFmpeg: `ffmpegConfigured: false`, `holdingMode: true`, `productionEnabled: false`; with portable `ATLAS_FFMPEG`: `ffmpegConfigured: true`, `approvedValid: true`.
  - Port conflict (`MLN_STUDIO_PORT` bound): clean `exit 1` with operator message; lock conflict (`409`): clean `exit 1` with operator message.
  - Empty `.atlas` Studio startup: **`9ms`**, loopback-only (`http://127.0.0.1:<port>`), authenticated `/api/draft` `200 OK`, clean shutdown.
  - `npm run build:preview`: **`18.86s`** (`18,861ms`, `exit 0`).
- **Scope Honesty:** Same-host clean-room rehearsal (`PARTIALLY VERIFIED`); independent physical company workstation test remains `NOT VERIFIED`.

---

## 3. Synthetic Workstation-Loss Recovery Rehearsal & Timings
- **Synthetic Dataset:** Approved content + modified draft (`products[0]`) + `12` synthetic WebP images + `3` PDF resources + `1` schedule + `1` Ed25519-signed candidate + `1` quarantined file in `.atlas/trash/` on a non-Git source folder.
- **Measured Timings:**
  - Encrypted backup creation (`105,823,739 B` / `100.9 MiB`): **`6.52s`** (`6,518ms`), verified `OK`.
  - Restore execution into fresh folder with spaces: **`1.55s`** (`1,549ms`).
  - Clean `npm ci`: **`34.85s`** (`34,854ms`).
  - Restored Studio startup: **`14ms`** (`holdingMode: true`, `productionEnabled: false`, `attestationKeyInitialized: false`).
  - Restored `npm run build:preview`: **`19.42s`** (`19,424ms`, `exit 0`).
  - **Total Same-Host Clean-Room Recovery Time:** **`55.84s`** (`55,841ms`, within `< 15 min` RTO target; excludes blank OS/Node install).
- **Parity & Exclusions:** `100%` SHA-256 parity across `approved.json`, `.atlas/draft.json`, `schedules/jobs.json`, `production/state.json`, and restored `public/media/` files. Confirmed `.atlas/production/keys/` (`SEC-01`) and `.atlas/trash/` are excluded from backups.

---

## 4. Ed25519 Signing-Key Custody & Windows NTFS ACL Verification
- Verified full synthetic lifecycle: uninitialized → initialized (`keyId: bcb5954e4f6fee7e`) → clean verify → rotation (`ea6631fb20781ad5`) → pre-rotation candidate fails closed (`key_mismatch`) → new candidate verifies → substituted trust anchor rejected → corrupted PEM rejected → missing key fails closed (`key_missing`).
- **Windows `icacls` Verification:** Confirmed Node POSIX `0o600` inherits Windows parent NTFS ACLs (`NT AUTHORITY\SYSTEM:(I)(F)`, `BUILTIN\Administrators:(I)(F)`, `<User>:(I)(F)`). Documented required BitLocker + private profile folder + NTFS ACL hardening in `docs/command-center/operations/SIGNING_KEY_CUSTODY.md`.

---

## 5. Deliverables & Verification Summary
- **Documentation:** `PORTABILITY_REGISTER.md`, `WORKSTATION_INSTALLATION.md`, `DISTRIBUTION_MANIFEST.md`, `BUSINESS_CONTINUITY_PLAN.md`, `SIGNING_KEY_CUSTODY.md` under `docs/command-center/operations/`.
- **Permanent Regression Tests:** Added `tests/atlas-legacy-portability.test.mjs` (`4` new tests: launcher static safety, empty-state spaces + port/lock conflicts, Ed25519 custody fail-closed checks, and non-Git backup creation/verification).
- **Release Gate 1:** Verified in `MLN-legacy-026` with `ATLAS_TEST_FFMPEG` configured; `32/32` protected files intact (`exit 0`).
