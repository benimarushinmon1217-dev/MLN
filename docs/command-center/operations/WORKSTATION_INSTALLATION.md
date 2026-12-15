# MLN WORKSTATION INSTALLATION GUIDE

**Target Platform:** Windows 11 (x64, NTFS) — **Same-host clean-room verified** (`NOT` yet certified on an independent physical company PC).

## 1. Prerequisites
| Component | Requirement | Notes |
| --- | --- | --- |
| Operating System | Windows 11 (NTFS, standard user account) | No Administrator rights required for daily Content Studio operation. |
| Node.js | `24.x` LTS (includes `npm`) | Verify with `node -v` and `npm -v`. |
| Git | Latest Windows Git (optional for basic local editing; required for Git-based release workflows) | Verify with `git --version`. |
| FFmpeg | Optional for text/image editing; required for MP4 video uploads & full automated tests | Place `ffmpeg.exe` on `PATH` or set user environment variable `ATLAS_FFMPEG` to its absolute path. |
| Web Browser | Microsoft Edge, Google Chrome, or Firefox | Used to open the `127.0.0.1` one-time Studio link. |

## 2. Clean Installation Steps
1. Obtain the approved MLN source archive (`atlas-handover-*.tar.gz`) or clone `benimarushinmon1217-dev/MLN` at the approved `main` commit.
2. Extract or clone into a local non-synced NTFS folder (spaces in folder names are supported, e.g. `C:\MLN Website\MLN Corporate App`).
3. Open a regular (non-Administrator) PowerShell terminal inside that folder and install locked dependencies:
   ```powershell
   npm ci
   ```
   *(Clean-room reference duration: `~35–37 seconds` on broadband.)*
4. Initialize local Studio configuration and verify workstation health:
   ```powershell
   npm run studio:setup
   node studio/workstation.mjs doctor
   ```
5. Confirm `doctor` reports `"approvedValid": true`, `"holdingMode": true`, `"productionEnabled": false`, and `"ledgerHealthy": true`.
6. Build a local preview to verify the static export pipeline:
   ```powershell
   npm run build:preview
   ```
   *(Clean-room reference duration: `~19–25 seconds`.)*
7. Double-click **`Launch Content Studio.cmd`** (no terminal knowledge required after setup) to open ATLAS Content Studio on `127.0.0.1`.
