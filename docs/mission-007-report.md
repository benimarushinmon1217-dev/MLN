# MLN — Mission 007 Repository Integrity & ATLAS Security Hardening Report

- **Date:** 2026-12-15 (UTC+8 local; 2026-12-14 UTC)
- **Repository:** `benimarushinmon1217-dev/MLN` (`D:\Ramoel\PORTFOLIO\MLN`)
- **Branch:** `codex/mln-premium-cinematic`
- **Verdict:** **PASS** *(Decoupled committed source/build/tests from the 10 uncommitted owner-controlled paths without fabricating company content; hardened ATLAS media lifecycle with fail-closed encrypted backup blocking, cross-process locking, single-read SHA-256 TOCTOU prevention, strict manifest basename/hash validation, and integrated Playwright Studio browser verification; all 61/61 workspace tests and clean-checkout verification pass.)*

---

## 1. Phase 1 — Repository Integrity & Owner-Content Decoupling

### Diagnosed Causes of `08e6e72` Clean-Checkout Failure
1. `scripts/public-files.mjs` listed 3 pending owner packaging artwork files (`images/voltshield-carton-reference.png`, `images/voltshield-package-window-unit.webp`, `images/voltshield-package-hanger-tab.webp`) in mandatory `fixedUiFiles`, causing `validate:content`, `build:preview`, and `foundation.test.mjs` to fail on a clean committed tree.
2. `src/components/home/hero-product-showcase.tsx` and `src/app/globals.css` hardcoded `/images/voltshield-package-window-unit.webp` and `/images/voltshield-carton-reference.png`.
3. `tests/foundation.test.mjs` hardcoded uncommitted `images/jhonna-manimtim-exec.webp`, and `tests/atlas-content.test.mjs` asserted unapproved variant names (`SilverVolt · 30 µF`, `GoldVolt · 60 µF`, `DiamondVolt · 120 µF`).

### Implemented Decoupling
- Added server helper [src/lib/optional-owner-assets.ts](file:///d:/Ramoel/PORTFOLIO/MLN/src/lib/optional-owner-assets.ts) (`resolveHeroPackshotAssets()`) resolving owner packshot assets when present under `public/images/` and falling back to committed `/images/voltshield-front-face-hd.webp` and `/images/voltshield-product-cutout.webp` in clean committed checkouts.
- Updated `HeroSection`, `HeroProductShowcase`, and `src/app/globals.css` (`--carton-reference-image`) so the working preview renders identically while clean committed builds contain zero missing asset references.
- Moved those 3 packaging images to `optionalOwnerUiFiles` in `scripts/public-files.mjs` (validated and published whenever present on disk).
- Generalized `tests/foundation.test.mjs` and `tests/atlas-content.test.mjs` to derive asset paths from `approved.json` and assert schema/capacitance invariants (`[30, 60, 120]`, `<capacitance> µF`) without hardcoding pending brand names or private files.

---

## 2. Phase 2 — ATLAS Media Lifecycle Security Hardening (`studio/media-lifecycle.mjs`)

1. **Encrypted backups fail-closed:** Audits strictly inspect `.atlas/backups/` and any configured `backupDestination` for `.atlas` / `.tar.gz` archives. Whenever uninspectable encrypted archives exist (or those directories fail validation), `audit()` emits a `blockingErrors` entry (`source: "encrypted-backup"`, `status: "blocked"`), marks unreferenced files `unknown` (`eligibleForQuarantine: false`), exits CLI with status `2`, and rejects `quarantine()` with HTTP `409`.
2. **Cross-process concurrency guard:** `acquireProcessLock()` inspects `.atlas/state.lock` (failing closed `409` if another live PID or corrupt lock holds state) and atomically acquires `.atlas/media-lifecycle.lock` (`open` with `wx`, `0o600`, `{ pid, token }`) inside `quarantine()` and `restore()`, safely reclaiming dead-PID stale locks (`ESRCH`).
3. **TOCTOU & Windows path-casing protection:** Added case-normalized containment helpers (`samePath`, `normalizedWithin`), re-verified `public` / `public/media` inside the lock before writes, and switched copy steps to single-read buffer verification + `writeFile(..., { flag: "wx", flush: true })` + post-write SHA-256 verification before unlinking originals.
4. **Crash-safe incremental manifests:** Per-file `fileStatus` (`copied` → `quarantined`) is flushed via `saveJson()` on every step; aborted `partialCopiedDest` files are unlinked cleanly on failure.
5. **Host path non-leakage & strict manifest integrity:** Removed host `manifestPath` from error strings (reporting `.atlas/trash/<batchId>/quarantine-manifest.json`), enforced strict `filename === basename(originalPath)` + duplicate rejection in `normalizeManifest()`, and added per-file trash SHA-256 digest checks in `listBatches()`.

---

## 3. Phase 3 — Permanent Browser & Security Regression Coverage

- Created maintained script `scripts/verify-studio-browser.mjs` and `"verify:studio-browser"` npm script (10 scenarios against an isolated `mkdtemp` Studio workspace: audit, filter, cancel, invalid confirm `400`, `PRUNE 2 FILES`, `RESTORE`, stale audit recovery, `409` non-overwrite collision, corrupt-draft fail-closed alert, encrypted-backup fail-closed alert, desktop `1440×900` / tablet `768×1024` / mobile `390×844` `0` overflow, keyboard `Tab`, and `3` Axe WCAG 2.1 AA scans with `0` violations).
- Expanded `tests/atlas-media-lifecycle.test.mjs` with an isolated security test suite covering encrypted-backup fail-closed blocking + CLI exit `2`, cross-process `media-lifecycle.lock` contention & dead-PID recovery, host path non-leakage, tampered manifest filename rejection, and tampered trash SHA-256 detection.

---

## 4. Verification Summary

- `npm run lint`: **0**
- `npm run typecheck`: **0**
- `npm test` (`ATLAS_TEST_FFMPEG` set): **0** (`61/61` pass: `23` static/silva/foundation + `38` atlas, `0` skipped)
- `npm run verify:studio-browser`: **0** (`10` scenarios, `3` Axe scans `0` violations, `0` overflow, `0` errors)
- `npm run studio:media-audit`: **0** (`0` files, `0` blocking errors)
- `npm run verify:release -- --preview`: **0** (`192` files, `35,446,973` B, `16` public pages, JS `216,393` B gz, CSS `38,616` B gz, HTTP checks pass)
- `npm run verify:hero-video`: **0** (`24` hero geometry checks, `2` video motion modes, `0` errors)
- **Clean-checkout verification (committed HEAD without 10 owner files):** Recorded in `.atlas/overnight-001/m007-clean-checkout.json`.
- **Protected file & trash invariance:** Verified `10/10` owner files and `4/4` `.atlas/trash/mission-005/` files unchanged.
