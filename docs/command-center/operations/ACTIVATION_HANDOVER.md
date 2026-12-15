# OPERATIONAL HANDOVER ACTIVATION HANDOVER — MISSIONS 026–027

**Status:** **STANDBY — NOT ACTIVATED (Awaiting Explicit Owner Authorization)**
**Prepared By:** VELOCITY Closeout (Mission `025`, `2026-12-15`)
**Target Campaign:** Operational Handover (`Missions 026–027`) under MAIN COMMAND CENTER

---

## 1. Authoritative Integrated Git Baseline
- **Repository:** `benimarushinmon1217-dev/MLN` (`D:\Ramoel\PORTFOLIO\MLN`)
- **Pre-`025` Integrated `origin/main`:** `52c41abc3754dff7b003f60d76bad47396c9b046` (PR `#31`, Mission `024`); verify latest `origin/main` after PR `#33` (`codex/perf-025`) merges before starting Mission `026`.
- **Preserved Operator Workspace:** `D:\Ramoel\PORTFOLIO\MLN` on `codex/mln-premium-cinematic` (`6fc17a3753611674b7b9e94549e66ff4b9cd8ba9`), `32/32` protected files unchanged.

## 2. Current Architecture Inventory
- **Public Showroom (`src/`):** Next.js `16.4.6` App Router static export (`output: "export"`, `trailingSlash: true`, `images: { unoptimized: true }`) outputting `17` HTML routes, `193` total files, zero runtime backend/DB/CMS/auth/SMTP.
- **Local Studio (`studio/`):** Loopback-only (`127.0.0.1`) ATLAS Content Studio (`server.mjs`, `drafts.mjs`, `publishing.mjs`, `media.mjs`, `media-lifecycle.mjs`, `schedules.mjs`, `backup.mjs`, `attestation.mjs`, `production-bridge.mjs`, `deployment-adapters.mjs`, `workstation.mjs`, `recovery.mjs`), frozen under ADR-06.
- **Quality & Budget Gates (`scripts/`, `tests/`):** `verify:release -- --preview`, `verify:budgets`, `verify:http`, `verify:hero-video`, `verify:browser`, `verify:studio-browser`, `studio:media-audit`, plus AEGIS/SENTINEL/POLARIS/VELOCITY unit suites.

## 3. Supported Workstation Requirements
- Windows 11 (validated host: x64, `>= 8–16 GiB` RAM, NTFS preserving Windows file/junction protections).
- Git (`>= 2.54`) configured cleanly; Chrome (`159+`) or Microsoft Edge (`159+`) for browser verification (`verify:browser`, `verify:studio-browser`).
- Offline loopback TCP `127.0.0.1` binding permitted by host firewall for ATLAS Studio & static preview server.

## 4. Node.js & Dependency Prerequisites
- **Node.js:** `v24.15.0` (verified; CI currently runs on `actions/setup-node@v4`).
- **Dependency Installation:** Clean lockfile install via `npm ci` (`package-lock.json` `lockfileVersion: 3`).
- **Runtime Dependencies:** Strictly `next@16.4.6`, `react@19.3.0`, `react-dom@19.3.0` (`0` prod vulnerabilities).

## 5. FFmpeg Requirements
- Optional for basic content text editing; **required** for Studio video transcoding/inspection and zero-skip `npm test` (`tests/atlas-media.test.mjs`).
- Configured via `ATLAS_TEST_FFMPEG` (verified workstation path: `C:\Users\Ramoel\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.1-full_build\bin\ffmpeg.exe`, with matching `ffprobe.exe`).

## 6. ATLAS Startup Requirements
- Launch locally only: `npm run studio` (starts `studio/server.mjs` on `127.0.0.1` with single-use token auth, HttpOnly cookies, and `Sec-Fetch-Site`/Origin CSRF guards).
- First-time / health checks: `npm run studio:setup`, `node studio/workstation.mjs doctor` (`MLN_ATLAS_STATE` override supported for isolated drills), `npm run studio:schedule`, `npm run studio:recovery`.

## 7. Local State & Backup Requirements
- Private operational state resides exclusively under `.atlas/` (`config.json`, `draft.json`, `history.json`, `schedules.json`, `production/`, `.atlas/trash/mission-005/`).
- Encrypted backups (`studio/backup.mjs`) exclude private workstation signing keys (`SEC-01` Sentinel `019`); backup/restore SOPs and physical off-machine backup drills belong to Missions `026–027`.

## 8. Workstation Portability Limitations
- Path-pinned `.atlas/` configs, FFmpeg binary path, and local workstation Ed25519 keystores do not auto-transfer across machines without running `workstation.mjs doctor`, `studio:setup`, and key-continuity rotation/recovery procedures verified in Mission `019`.

## 9. Attestation Key Continuity Requirements
- Release candidate attestation (`studio/attestation.mjs`) uses workstation-local Ed25519 keys intentionally excluded from encrypted backups (`RSK-01`, Mission `019`).
- Operators restoring onto a replacement PC must expect `key_missing` diagnostics, rotate keys explicitly, and re-attest fresh candidates; never copy raw private keys via insecure shared backups or commit them to Git.

## 10. Current Performance Budgets
- Enforced deterministically by `npm run verify:budgets` (`scripts/check-performance-budgets.mjs`):
  - Runtime deps strictly `<= 3` (`next`, `react`, `react-dom`).
  - Gzipped JS `<= 250,000` B (current `226,105` B), gzipped CSS `<= 45,000` B (current `39,248` B).
  - Public images/social `<= 4 MiB` (`4,194,304` B), public videos `<= 30,000,000` B, single asset `<= 25 MiB` (`26,214,400` B).
  - Zero initial `.mp4` loads before modal open, zero external third-party requests, directory compression + HTTP `206`/`416` Range intact.

## 11. Browser Compatibility Limitations
- Locally verified on Windows 11 desktop (`Chrome 159`, `Edge 159`, `Playwright Chromium 160`, `Playwright Firefox 162`, `Playwright WebKit 27.2`) and synthetic degraded/throttled modes.
- **Unverified Platforms (`NOT VERIFIED`):** Physical Android Chrome handsets, physical macOS Safari, physical iOS Safari (Playwright WebKit is an engine proxy only, not Apple device certification), and live Cloudflare edge hosting behavior (`RSK-03`/`TD-05` `DEFERRED`).

## 12. Remaining Technical Debt
- **`TD-01` (Deferred):** `src/app/globals.css` (`~39.2 KiB` gzipped) size/structure accepted for stability (`ADR-06`/`VDR-003`).
- **`TD-02` (Deferred):** `4` Mission `005` quarantined files in `.atlas/trash/mission-005/` await explicit owner disposal decision during/after Operational Handover.
- **`TD-05` / `RSK-03` (Deferred):** Live Cloudflare Pages vs. Workers Static Assets HTTP `Range` (`206 Partial Content`) confirmation pending future authorized staging.

## 13. Company Operational Responsibilities
- Author, review, and approve corporate copy, pricing, specifications, contact channels, and final product/team artwork in ATLAS Studio before publishing `src/content/approved.json`.
- Maintain offline encrypted backups and rotate attestation keys per staff runbooks (`026–027`).
- Keep annual hosting/domain budget aligned to `PHP 600–2,000/yr` domain registration with free static tier verification.

## 14. Manual Acceptance Requirements
- Owner walkthrough & human acceptance of POLARIS (`7.7`), VELOCITY real-device spot checks (Android Chrome + iPhone Safari + macOS Safari), company content sign-off on `src/content/approved.json` and `public/images/*`, and manual staff rehearsal of backup/restore/rollback runbooks in Missions `026–027`.

## 15. Deployment Authorization Restrictions
- **Pre-Launch Holding Mode remains ACTIVE (`holdingMode: true`, `productionEnabled: false`).**
- `createCloudflareStaticAssetsAdapter()` fails closed with `403`. Zero Cloudflare/Vercel deploys, DNS changes, or public content launches are authorized until separate written Gate 3 owner sign-off + Independent Audit (`028–029`) + RC Consolidation (`030`).

## 16. Proposed Operational Handover Acceptance Criteria (Missions `026–027`)
1. Complete non-technical staff SOPs covering startup, drafting, media audit/quarantine/restore, preview/approval, encrypted backup creation, and replacement-workstation disaster recovery (`019` key rotation rehearsal).
2. Clean-room rehearsal on an isolated workstation state directory passing `workstation.mjs doctor` with zero owner-file mutation (`32/32` protected baseline intact).
3. Explicit operator training checklist for resolving `409` corrupt-ledger, stale lock, blocked-publish, and `TD-02` quarantine prompts without developer intervention.
4. Zero regressions across Gate 1 (`verify:release -- --preview`, `verify:budgets`, `verify:browser`, `verify:studio-browser`, `npm audit --omit=dev`).
