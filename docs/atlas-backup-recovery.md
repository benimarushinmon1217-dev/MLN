# ATLAS Backup & Disaster Recovery Runbook

**Implementation:** `studio/backup.mjs`, `studio/recovery-archive.mjs`, `studio/production-bridge.mjs`
**Verification Status:** Encrypted backup, verification, clean-folder restoration (including `.atlas/production/` metadata without secrets), and corrupt-password rejection `VERIFIED_LOCALLY` in `tests/atlas-production-bridge.test.mjs` and `tests/atlas-backup.test.mjs`. Physical external hardware removal & corporate handover drills deferred to handover.

---

## 1. Complete Operational Recovery Inventory

An **Encrypted backup** (`kind: "backup"`) created via Studio backs up:
1. Tracked public source & static configuration (`src/`, `public/`, `scripts/`, `studio/`, `tests/`, `docs/`, `package*.json`).
2. Current approved site data (`src/content/approved.json`) and referenced media.
3. Private workstation state (`private/` prefix):
   - `.atlas/draft.json` (private edits)
   - `.atlas/draft-checkpoints/` (autosave slots)
   - `.atlas/media/` (private raw & sized uploads)
   - `.atlas/schedules/` (pending/completed records — reset cleanly on restore so stale schedules never misfire online)
   - `.atlas/releases/` (prepared release history)
   - `.atlas/production/` (**Mission 014 addition:** immutable release candidate manifests, artifacts, and `state.json` history ledger)
   - `.atlas/draft-git/` & workspace Git bundles.

### Explicitly Excluded From Backups (By Design)
- `.env*`, `*.pem`, `*.key`, `*.pfx`, `.git-credentials`, `local.settings.json`, environment variables (`ATLAS_CF_API_TOKEN`, etc.).
- Ephemeral lock/temp files (`*.lock`, `*.tmp`, `*.part`), `node_modules/`, `out/`, `.next/`, `previews/`.

---

## 2. External Company Backup Strategy (PHP 0 Recurring Cloud Cost)

- **Zero paid cloud storage required:** Configure **Workstation settings → Backup folder (`backupDestination`)** to an encrypted company removable SSD/USB drive or local corporate NAS directory outside the repo.
- **Verification on copy:** When `useConfiguredDestination` is checked, `studio/backup.mjs` copies the `.atlas` archive using `COPYFILE_EXCL` and verifies byte-for-byte SHA-256 parity between workstation archive and external copy.

---

## 3. Verified Recovery Scenarios

| Scenario | Test Coverage | Observed Outcome |
| --- | --- | --- |
| **Valid encrypted backup & restore** | `atlas-production-bridge.test.mjs` & `atlas-backup.test.mjs` | Restores `production/state.json`, candidate digests, drafts, and media into fresh workspace cleanly (`restored.entries > 0`) |
| **Zero credential leakage in backup** | `atlas-production-bridge.test.mjs` | `ATLAS_CF_API_TOKEN` injected in env never appears inside restored `.atlas` files or manifests |
| **Wrong passphrase / tampered archive** | `atlas-production-bridge.test.mjs` | Rejected before extracting a single file cleanly |
| **Target directory already exists** | `studio/backup.mjs` line 480 | Refuses overwrite cleanly (`400`) requiring a clean target folder |
| **Interrupted upload recovery after restart** | `reconcileInterruptedSimulation()` | Moves ambiguous mid-flight state cleanly to `REMOTE_STATE_UNKNOWN` rather than falsely marking live |
| **Offline workstation hardware loss drill** | `atlas-sentinel-recovery.test.mjs` (`FM-03`) | Clean restore achieves exact SHA-256 parity (`src/content/approved.json`, `.atlas/draft.json`, `production/state.json`) well under 15m RTO; excludes `production/keys/` (`SEC-01`), flags restored pre-backup candidates as `key_missing`, and freshly initializes Ed25519 keys on next `prepareCandidate()` |

---

## 4. Clean-Workstation Restore & Ed25519 Key Continuity SOP

Because `.atlas/production/keys/` is intentionally excluded from encrypted backups (`SEC-01`), recovering onto a replacement workstation intentionally does **not** copy old workstation private signing keys:
1. Restore the `.atlas` backup into a clean directory (`confirmation: "RESTORE"`).
2. Pre-restore release candidates cleanly report `attestation.status = "key_missing"` (`verified: false`, fail-closed).
3. Run `prepareCandidate()` on the restored workstation to generate a fresh local Ed25519 keypair and sign a freshly verified candidate; use `rotateAttestationKey()` (`studio/production-bridge.mjs`) for explicit key rotation (`key_mismatch` invalidates pre-rotation candidates cleanly).
