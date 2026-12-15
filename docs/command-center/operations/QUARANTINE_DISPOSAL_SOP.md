# MLN Quarantined Media Disposal Standard Operating Procedure (SOP)

**Related Technical Debt:** `TD-02` (4 protected superseded personal-photo files in `.atlas/trash/mission-005/`).  
**Current Status of `TD-02`:** **`DEFERRED` — OWNER-GATED.** This SOP defines the safe procedure for future authorized disposal. **No real quarantined files in `.atlas/trash/mission-005/` were modified or deleted during LEGACY.**

---

## 1. Purpose & Safety Guarantees
ATLAS's Media Lifecycle Manager moves explicitly selected orphaned public files into private `.atlas/trash/<batch-id>/` along with a SHA-256 `quarantine-manifest.json` (or legacy `manifest.json` for Mission 005) so accidental removals can be reversed cleanly. Because quarantined files remain on disk, this SOP governs **when and how** quarantined batches may be permanently disposed of without risking data loss or breaking public builds.

## 2. Mandatory Pre-Disposal Gate (All 6 Conditions Required)
A quarantined batch may **only** be permanently deleted when **all six** conditions are satisfied:
1. **Explicit Written Executive Owner Authorization:** Written approval naming the exact `<batch-id>`, filenames, and SHA-256 digests.
2. **Minimum Cooling-Off Period:** At least **30 days** elapsed since quarantine (unless an urgent legal/privacy takedown is authorized in writing by the Executive Owner).
3. **Zero Active References Confirmed:** `npm run studio:media-audit` confirms none of the quarantined filenames are referenced by `approved.json`, `draft.json`, or `scripts/public-files.mjs`.
4. **Clean Build & Verification Confirmed:** `npm run verify:release -- --preview` passes with zero missing-media warnings.
5. **Fresh Encrypted Backup Verified:** A verified encrypted `.atlas` backup of the current healthy state exists *prior* to disposal.
6. **Manifest Integrity Verified:** The quarantine batch's `quarantine-manifest.json` (or legacy `manifest.json`) is readable and every file's on-disk SHA-256 matches the manifest record (ensuring no tampering or wrong-folder targeting).

## 3. Step-by-Step Disposal Procedure (Technical Administrator Only)
1. **Stop ATLAS Content Studio** so no active operation holds a lock.
2. **Verify batch manifest and SHA-256 hashes** (read-only) against the written Executive Owner authorization list.
3. **Confirm exact target path** is strictly inside `<MLN_ATLAS_STATE>/trash/<authorized-batch-id>/` (never `public/` and never `.atlas/media/`).
4. **Archive the disposal record** (batch ID, filenames, SHA-256 hashes, authorization date, operator name, disposal timestamp) into the corporate operations log (never inside public Git).
5. **Remove only the authorized batch folder** (`Remove-Item -Recurse -Force "<target-batch-dir>"`).
6. **Post-Disposal Verification:**
   - Run `node studio/workstation.mjs doctor` (`approvedValid: true`, `ledgerHealthy: true`).
   - Run `npm run studio:media-audit` (zero missing references).
   - Run `npm run verify:release -- --preview` (exit `0`).

## 4. Synthetic Verification Status
This SOP was verified during Mission 027 using an **isolated synthetic temporary workspace** (audit → quarantine → manifest/SHA-256 verification → restore check → authorized synthetic batch disposal → post-disposal audit). The 4 real protected files in `.atlas/trash/mission-005/` remain **100% untouched** (`32/32` protected baseline verified).
