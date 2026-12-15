# ATLAS Workstation Setup & Portability Guide

**Target Environment:** Designated MLN company workstation (Windows 11 primary; cross-platform Node paths)
**Verification:** Isolated `node studio/workstation.mjs doctor` verified (`VERIFIED_LOCALLY`).

---

## 1. Workstation Prerequisites (No Personal Paths or Cloud Accounts Required)

- **Operating System:** Windows 11 (or macOS / Linux equivalent) — zero admin privileges or OS service registration required.
- **Node.js:** **v24.x or newer** (`v24.15.0` verified) + matching `npm`.
- **Git CLI:** Required for release-base audits and local encrypted archive bundling of tracked source files (local authoring & candidates also tolerate non-Git directories safely).
- **FFmpeg binary (for MP4 media uploads/builds):** Provided via WinGet or company package directory and configured per user via `ATLAS_FFMPEG` (or `ATLAS_TEST_FFMPEG` during verification) without system-wide admin changes.
- **No external accounts or payments required:** Runs entirely offline on local storage (`127.0.0.1`).

---

## 2. Installation, Daily Startup & Shutdown

1. Clone or extract the company repository archive to a non-temporary corporate folder (for example, `C:\MLN\Website` — zero hardcoded personal folder dependencies remain in Studio).
2. Install pinned dependencies once while online: `npm ci --ignore-scripts`.
3. Verify workstation health safely without network calls:
   ```bash
   node studio/workstation.mjs setup
   node studio/workstation.mjs doctor
   ```
4. Launch Studio cleanly for operators: `npm run studio`.
5. Shut down cleanly by pressing `Ctrl + C` in the terminal (automatically closes active previews, releases `state.lock`, and shuts down HTTP connections cleanly).

---

## 3. Data, Configuration & Backup Locations

| Purpose | Location | Git-Tracked? | Notes |
| --- | --- | --- | --- |
| Public approved content | `src/content/approved.json` | Yes (at sign-off) | Never includes private drafts |
| Private drafts & autosaves | `.atlas/draft.json`, `.atlas/draft-checkpoints/` | No (gitignored) | Auto-retains 12 slots |
| Private uploads & media trash | `.atlas/media/`, `.atlas/trash/` | No (gitignored) | Recoverable asset quarantine |
| Production bridge ledger & candidates | `.atlas/production/state.json`, `candidates/` | No (gitignored) | Retains up to 12 immutable snapshots |
| Local encrypted backups | `.atlas/backups/*.atlas` | No (gitignored) | Passphrase-encrypted (min 12 chars); configure `backupDestination` for removable drive copy |
| Scoped publish credentials *(future)* | Workstation process env (`ATLAS_CF_API_TOKEN`) | **Never** | Set only at Mission 015/016 launch; never stored in repo or JSON |

---

## 4. Workstation Migration & Hardware Failure Recovery

1. **Before migrating:** Run **Backups & restore → Create archive (`Encrypted backup`)** with **Copy to configured backup directory** pointed at an offline company USB drive or corporate share. Keep backup passphrase in MLN's password vault (never on the same drive in plaintext).
2. **On replacement workstation:** Install Node 24+, Git, and FFmpeg → verify a fresh checkout → run `Backup & restore → Verify archive` → `Restore to folder` (`confirmation: RESTORE`) into the new clean folder.
3. **Important security guarantee:** Restoring an archive automatically resets live Git deployment mode and clears unverified interrupted operations so the new machine boots safely in Pre-Launch Holding Mode (`holdingMode: true`) until authorized.
4. **Software updates:** Pull verified tags from MLN's company Git repository (`git pull --ff-only`), run `npm ci --ignore-scripts`, run `node studio/workstation.mjs doctor`, then re-launch `npm run studio`.
