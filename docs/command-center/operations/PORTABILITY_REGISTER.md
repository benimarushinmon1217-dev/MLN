# MLN WORKSTATION PORTABILITY REGISTER

**Audited:** `2026-12-15` (Mission `026`, `codex/legacy-026`)

| Dependency / Mechanism | Classification | Findings & Remediation |
| --- | --- | --- |
| Node.js `>= 24.x` + `npm` | **Required runtime prerequisite** | Verified via `Launch Content Studio.cmd`, `studio/workstation.mjs`, and clean-room `npm ci` (`36.8s`). |
| `node_modules` (`package-lock.json` v3) | **Required runtime prerequisite** | Installed via `npm ci`; `Launch Content Studio.cmd` checks presence and refuses silent installation. |
| FFmpeg (`ATLAS_FFMPEG` or `PATH`) | **Required maintenance prerequisite (for MP4 ingestion & zero-skip tests)** | Aligned `studio/media-video.mjs` with `studio/workstation.mjs` (`ATLAS_FFMPEG || ATLAS_TEST_FFMPEG || 'ffmpeg'`). Missing FFmpeg degrades cleanly (`ffmpegConfigured: false`). |
| Git (`>= 2.x`) | **Required maintenance prerequisite (optional for basic non-Git backup/preview)** | Fixed `studio/backup.mjs` `sourceFiles()` (`LEG-026-01`) so restored non-Git workstations create encrypted backups via allowlisted walk without `.git`. |
| Windows Chromium / Edge | **Optional developer convenience (required for automated browser QA)** | Not needed to edit content; any modern browser opens the `127.0.0.1` Studio URL. |
| VS Code, AI coding assistants, Serena MCP, Graphify | **Optional developer convenience** | Strictly zero runtime or content-operation dependency (`0` references in `src/` or `studio/`). |
| Global npm packages / personal env vars | **Optional developer convenience** | Not required for `npm ci`, `Launch Content Studio.cmd`, `npm run studio`, or `npm run build:preview`. |
| Hardcoded developer path in `docs/atlas/EVERYDAY_MANUAL.md` | **Unnecessary portability defect (FIXED)** | Replaced `D:\Ramoel\PORTFOLIO\MLN` with `<your MLN installation folder>` and corrected accepted upload formats (`JPEG, PNG, WebP, MP4, PDF`). |
| `Launch Content Studio.cmd` bare 5-line script | **Unnecessary portability defect (FIXED)** | Hardened with Node `>= 24` check, `node_modules` check, `%~dp0` quoting for paths with spaces, loopback/holding-mode banner, and friendly exit guidance. |
| Cloudflare account / domain registrar | **External company-owned dependency** | Disabled in Pre-Launch Holding Mode (`holdingMode: true`, `productionEnabled: false`). |
