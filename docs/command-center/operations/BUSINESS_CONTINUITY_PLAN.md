# MLN BUSINESS CONTINUITY & DISASTER RECOVERY PLAN

## 1. Verified Workstation-Loss Recovery Rehearsal (Mission `026`, Same-Host Clean Room)
- **Synthetic Dataset:** Approved content + modified draft (`products[0]`) + `12` WebP product images + `3` PDF resources + `1` schedule + `1` Ed25519-signed candidate + `1` synthetic quarantined file in `.atlas/trash/`.
- **Measured Timings (Separated — Never Equate Extraction With Full Recovery):**
  - Encrypted backup creation (`atlas-backup-*.atlas`, `105,823,739 B` / `100.9 MiB`): **`6.52s`** (`6,518ms`)
  - Encrypted archive verification & restore into fresh path with spaces: **`1.55s`** (`1,549ms`)
  - Clean `npm ci` dependency installation: **`34.85s`** (`34,854ms`)
  - First Studio startup & authenticated `/api/production-bridge` readiness: **`0.014s`** (`14ms`)
  - Clean `npm run build:preview` static export: **`19.42s`** (`19,424ms`)
  - **Total Same-Host Clean-Room Recovery Time:** **`55.84s`** (`55,841ms`)
- **Integrity Verification:** `100%` SHA-256 byte-exact parity across `src/content/approved.json`, `.atlas/draft.json`, `.atlas/schedules/jobs.json`, `.atlas/production/state.json`, and restored `public/media/` images and PDFs. Restored workstation booted cleanly in `holdingMode: true`, `productionEnabled: false`.
- **Important Backup Exclusion Boundaries:**
  1. `.atlas/production/keys/` (Ed25519 private signing key) is **intentionally excluded** (`SEC-01`). After restore onto a new PC, operators see `attestationKeyInitialized: false` / `key_missing` on old candidates and must initialize/rotate a fresh workstation key and re-attest new candidates.
  2. `.atlas/trash/` (quarantined media vault) is **not included** in `stateTrees` inside `.atlas` backups. Review or dispose quarantine batches before retiring a workstation.

## 2. Recovery Objectives Assessment (`docs/command-center/sentinel/RECOVERY_OBJECTIVES.md`)
| Objective | Target | Status | Basis |
| --- | --- | --- | --- |
| Workstation Content RPO | `0` committed/approved loss; `<= 1` active edit session | **PARTIALLY VERIFIED** | Verified byte-exact parity on same-host clean-room restore; depends on operator following off-workstation backup cadence. |
| Workstation Recovery RTO | `< 15 minutes` | **PARTIALLY VERIFIED** | `55.8s` measured on same-host clean room (excluding OS/Node.js installation on a blank physical PC). |
| Public Site Availability | `100%` independent of workstation once hosted | **NOT VERIFIED (PRE-LAUNCH)** | Static export architecture verified locally; live hosting activation remains prohibited. |
