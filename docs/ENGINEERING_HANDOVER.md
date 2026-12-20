# MLN — Engineering Handover & Operations Guide

## Current continuation

Use the [consolidated morning handover](operations/overnight-readiness/08-morning-handover.md) for the overnight branch, verification and next action. The older workspace records below are historical. Keep PR #53 and Mission 030 unchanged. No hosted action is authorized by the local review.


> **Audience:** Incoming AI engineering agents (Antigravity, Codex, Copilot) and repository maintainers.
> **Purpose:** Resume MLN development, verification, and release preparation safely from local repository artifacts without depending on prior chat transcripts.

---

## 1. Architecture & Strict Boundaries

- **Framework:** Next.js `16.4.6` (App Router, Turbopack, React `19.3.0`, TypeScript `5.9.3`, Tailwind CSS `4.3.3`) configured with `output: "export"`, `images: { unoptimized: true }`, and `trailingSlash: true` (`next.config.ts`).
- **Hosting Model:** Static files exported to `out/` and targeted for Cloudflare Pages (PHP `90,000` budget ceiling, domain-only recurring operational cost).
- **Hard Boundaries (`AGENTS.md` & `.github/copilot-instructions.md`):**
  1. **Public site (`src/`):** Pure static export. No database, runtime API routes, server sessions, user login, SMTP, or online inquiry collection.
  2. **Content authoring (`studio/`):** Loopback-only (`127.0.0.1`) ATLAS Content Studio (`npm run studio`). Drafts, uploads, credentials, backups, and operation logs remain under `.atlas/` (or `MLN_ATLAS_STATE`), outside public source and `out/`.
  3. **Private member system:** Completely separate from this repository. Do not connect, emulate, or recreate it here.
  4. **Never fabricate company facts:** Technical specs, electrical ratings, certifications, pricing, leadership visibility, contact channels, and origin URLs require formal MLN owner sign-off.

---

## 2. Workstream & Repository State

- **Git Branch:** `codex/mln-premium-cinematic` (local only; no remote upstream pushed)
- **Prior Base HEAD:** `987f9dd36c70fca8774a3da669c705350c6332e4` (`987f9dd`) — preserved as direct ancestor
- **Consolidated Local Engineering Commit Stack (Mission 005):**
  1. `998051e` — `chore(hygiene): ignore .serena state and align cross-agent instructions`
  2. `c764e4c` — `feat(foundation): consolidate static build scoping and foundation tests`
  3. `aa76451` — `feat(atlas): consolidate local Content Studio workflows, media handling, and docs`
  4. `1e6c902` — `feat(silva): consolidate product discovery, search, comparison, finder, shortlist, and resources`
  5. `fedb2e8` — `feat(apex): consolidate kinetic experience, 3D showcase, video feed, and stabilization`
  6. `08cdf78` — `test(qa): integrate permanent hero geometry and video-feed regression coverage`
  7. Final documentation/handover commit (`docs(engineering): ...`) — exact commit hash recorded externally in `.atlas/mission-005/final-head.txt`.
- **Remaining Uncommitted Owner-Controlled Content (10 paths — Hold Gate):**
  - `src/content/approved.json` and `9` pending `public/images/*` concept/executive files (`jhonna-manimtim-exec.webp`, `leomar-briones-exec.webp`, `voltshield-carton-reference.png`, `voltshield-device-{30,60,120}-view.webp`, `voltshield-package-{front-concept,hanger-tab,window-unit}.webp`) remain uncommitted pending formal MLN sign-off.
- **Workstream Summary:**
  - **FOUNDATION:** Operational & committed (`c764e4c`).
  - **ATLAS:** Operational & committed (`aa76451`), extended in Mission 006 with Safe Media Lifecycle Management (`studio/media-lifecycle.mjs`, `studio/media-audit-cli.mjs`, `#mediaLifecycle`).
  - **SILVA:** Implemented, verified & committed (`1e6c902`).
  - **APEX & Stabilization (Missions 002–004):** Stabilized, CSS-cleaned (`7,148` lines / `38,598` B gzipped; further CSS refactoring deferred by owner), and committed (`fedb2e8`, `08cdf78`).
  - **Mission 005:** Created post-Mission-004 checkpoint (`.atlas/mission-005/checkpoint/`), executed isolated recovery rehearsal (`52/52` tracked + `19/19` untracked restored; `finalize-static-export.mjs --source-only` + `tests/foundation.test.mjs` passed), quarantined the 3 superseded `public/media/26cc4c2e5e*` files into `.atlas/trash/mission-005/`, consolidated local Git commits, and re-verified the full local suite.
  - **Mission 006 (Current Uncommitted Engineering Work):** Implemented ATLAS Safe Media Lifecycle Management (read-only dry-run audit across 6 authoritative content sources + sibling derivative inheritance + fail-closed error handling, `npm run studio:media-audit`, Studio `#mediaLifecycle` UI + loopback/CSRF API endpoints, SHA-256-verified recoverable quarantine into `.atlas/trash/<batchId>/`, and collision-safe restoration supporting both schema v2 and legacy Mission 005 manifests). Also verified in Phase A that committed `HEAD` (`08e6e72`) alone cannot build/pass tests independently because `scripts/public-files.mjs` and `tests/atlas-content.test.mjs` depend on the 10 uncommitted owner-controlled files.

> **Git Rule:** Remote pushes, force pushes, history rewriting, destructive resets, permanent deletion of quarantined files, and committing unapproved company content remain prohibited without explicit owner authorization.

---

## 3. Environment Configuration & Tooling

Configure these local shell variables on this Windows workstation so automated tests and benchmarks run without skips (never store secrets or tokens in Git or `.atlas/` docs):

```powershell
# Enables FFmpeg video transcode verification in tests/atlas-media.test.mjs (0 skipped tests)
$env:ATLAS_TEST_FFMPEG = "C:\Users\Ramoel\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.1-full_build\bin\ffmpeg.exe"

# Points scripts/atlas-lighthouse.mjs at local Lighthouse 13.8.0 CLI
$env:ATLAS_LIGHTHOUSE_CLI = "D:\Ramoel\PORTFOLIO\MLN\.atlas\foundation\lab-tools\node_modules\lighthouse\cli\index.js"

# Optional browser test overrides
# $env:MLN_BROWSER_CHANNEL = "chrome"          # default: "chrome" (Chromium 159.0.8154.59 verified)
# $env:MLN_BROWSER_EVIDENCE_DIR = ".atlas\mission-004\browser"
```

- **Release Origin Variable (Owner-Approved Production Releases ONLY):**
  - `NEXT_PUBLIC_SITE_URL="https://<approved-domain>.com"` — required only for `npm run build:release` / `npm run verify:release`. Never run a production release build with an invented placeholder origin. Always use `npm run build:preview` and `npm run verify:release -- --preview` for local engineering work.
- **Serena MCP & Playwright:**
  - `.serena/` is ignored in `.gitignore` so local semantic index files stay untracked.
  - Both `scripts/verify-browser.mjs` and `scripts/verify-hero-video.mjs` use installed `playwright-core` (`1.59.1`) launching local Chrome against `scripts/serve-static.mjs`.

---

## 4. Verification Commands

Run all commands from `D:\Ramoel\PORTFOLIO\MLN` after building (`npm run build:preview`):

| Command | Purpose |
| --- | --- |
| `npm run lint` | Run ESLint across workspace |
| `npm run typecheck` | Run `next typegen && tsc --noEmit` |
| `npm test` | Run TypeScript tests (`static`, `silva`), `foundation.test.mjs`, and `tests/atlas-*.test.mjs` including `tests/atlas-media-lifecycle.test.mjs` (`60/60` tests; set `ATLAS_TEST_FFMPEG` first so media tests run instead of skipping) |
| `npm run studio:media-audit` | Run read-only dry-run audit of `public/media/` against all authoritative Studio sources (add `-- --json` for structured output; never mutates files) |
| `npm run build:preview` | Build static `out/` export with `noindex` preview headers/directives |
| `npm run inspect:export -- --preview` | Verify exported HTML count, sitemap count (`0` in preview), chunk budgets, and media inventory |
| `npm run verify:http` | Smoke-test `out/` HTTP status codes, headers, byte ranges, redirects, and absent/private paths |
| `npm run verify:hero-video` | Standalone Playwright check: `24` hero geometry combinations (`320–1920px`, light/dark) + smooth/reduced-motion video-feed race/focus/scroll checks |
| `npm run verify:browser` | Full browser QA suite: `288` layouts, `64` axe scans, `24` hero geometry checks, video-feed suite, kinetic geometry, theme contrast, and no-JS smoke checks |
| `npm run verify:studio-browser` | Isolated Playwright Studio browser QA (lifecycle audit, quarantine, restore, collisions, corrupt draft & encrypted-backup fail-closed alerts, Axe WCAG 2.1 AA, responsive desktop/tablet/mobile) |
| `npm run verify:release -- --preview` | End-to-end gate running `lint`, `test`, `build:preview`, `typecheck`, and `verify:http` |
| `npm audit` / `npm ls --depth=0` | Check dependency security and installed versions |
| `node scripts/atlas-lighthouse.mjs out <evidenceDir> --pages-compression / /products/ /products/electric-current-correctors/ /products/cardiovolt-food-supplement/ /search/` | 3-trial mobile Lighthouse performance benchmark using local Brotli/Gzip proxy |

---

## 5. Durable Evidence & Checkpoint Recovery

All verification logs, screenshots, Lighthouse outputs, and checkpoint bundles live inside gitignored `.atlas/`:

- **Mission 003 evidence:** `.atlas/mission-003/` (`logs/`, `mission-002-before/`, `mission-002-after/`, `phase-d-geometry/`, `lighthouse-repo/`, `lighthouse-4cat/`, `maintainability/`)
- **Mission 004 checkpoint & QA:** `.atlas/mission-004/checkpoint/`, `.atlas/mission-004/css-qa/`, `.atlas/mission-004/browser/`, `.atlas/mission-004/logs/`, `.atlas/mission-004/lighthouse-repo/`, `.atlas/mission-004/lighthouse-4cat/`, `.atlas/mission-004/asset-cleanup-manifest.json`
- **Mission 005 pre-consolidation checkpoint, rehearsal & quarantine:** `.atlas/mission-005/checkpoint/`, `.atlas/mission-005/recovery-rehearsal.json`, `.atlas/mission-005/logs/`, `.atlas/mission-005/browser/`, `.atlas/mission-005/final-head.txt`, and `.atlas/trash/mission-005/` (quarantined files + `quarantine-manifest.json`)
- **Mission 006 checkpoint, isolated verification & QA:** `.atlas/mission-006/checkpoint/` (`HEAD.txt`, `git-status.txt`, `unstaged.patch`, `owner-hashes.json`, `owner-snapshot/`, `out-hashes-before.json`, `m005-trash-hashes.json`), `.atlas/mission-006/committed-head-verification.json`, `.atlas/mission-006/studio-browser/` (Playwright Studio QA screenshots + `results.json`), `.atlas/mission-006/browser/`, and `.atlas/mission-006/logs/`

**To verify or restore the pre-consolidation checkpoint from `987f9dd36c70fca8774a3da669c705350c6332e4`:**
See exact isolated clone instructions in `.atlas/mission-005/checkpoint/RECOVERY.md` (rehearsed in Mission 005 with `0` content mismatches).

---

## 6. Remaining Technical Debt & Safe Cleanup Design

### 6.1 CSS Technical Debt (`src/app/globals.css`)
Mission 004 safely removed `-961` confirmed-dead lines (`.hero-mini-player*` and `.hero-product-stage__back-*`), leaving `7,148` lines (`1,499` rules). Remaining debt deferred for a dedicated future Mission 005:
- **Preserved hero candidate selectors (verify before touching):** `.hero-product-stage__front-brand-*`, `.hero-product-stage__hanger*`, `.hero-product-stage__top-slot`, and `.hero-product-stage__packshot` were left in place pending dedicated interactive/responsive audit.
- **Structural consolidation:** Deduplicate `205` repeated selector+media blocks (`.hero-product-stage__object`, `.hero-product-stage__viewer`, `4` `:root` / `:root[data-theme="dark"]` blocks), normalize overlapping `@media` breakpoints (e.g. `max-width: 700px` vs `min-width: 700px` and `699px`/`640px`/`40rem`), and move component rules inside `@layer components` to reduce the remaining `70` `!important` flags.

### 6.2 Quarantined Assets & Implemented Safe Media Lifecycle Management (Mission 006)
- **Quarantined Orphaned Assets (`.atlas/trash/mission-005/`):** The 3 superseded `public/media/26cc4c2e5e*.webp` files (`113,112` B total) were hash-verified and moved into `.atlas/trash/mission-005/` under owner authorization (not permanently deleted). See `.atlas/trash/mission-005/quarantine-manifest.json` for SHA-256 digests and one-line restoration commands.
- **Implemented Safe Media Lifecycle Management (`studio/media-lifecycle.mjs`):**
  1. Preserves additive writes in `installReferencedMedia()` during `apply-local` and `publish` so active rollbacks and older snapshots remain intact.
  2. Provides read-only dry-run inspection (`npm run studio:media-audit` / `-- --json`) and Studio UI (`#mediaLifecycle`) classifying managed files across `src/content/approved.json`, `draft.json` (`content` and `base`), `draft-checkpoints/*.json`, `local-source-backups/*.json`, `releases/<id>/{private,review}.json`, and `schedules.json` (`referenced`, `protected`, `orphan`, `unknown`), inheriting protection across `mediaId` sibling variants and failing closed on corrupt/unreadable sources or uninspectable encrypted `.atlas` backup archives.
  3. Requires stale-checked `auditId` + explicit confirmation (`PRUNE N FILES`) under in-process mutex and `.atlas/media-lifecycle.lock` / `.atlas/state.lock` contention guards to move orphans with single-read SHA-256 verification and incremental crash-safe manifests into `.atlas/trash/<batchId>/`, and supports collision-safe restoration (`RESTORE <batchId>`) with strict manifest filename + trash SHA-256 checks for both v2 manifests and legacy Mission 005 manifests without permanent deletion or auto-pruning. Note that quarantined files remain on disk consuming storage until removed intentionally.

---

## 7. Proposed Off-Site Backup Procedure (Zero Recurring Cost)

Preserve encrypted off-site recoverability without provisioning paid storage or committing secrets:
1. Ensure private Studio state is consistent and run an interactive encrypted archive using the existing Studio recovery CLI (`package.json` `studio:recovery`):
   ```powershell
   node studio/recovery.mjs backup C:\Path\Outside\Repo\MLN-Backups
   node studio/recovery.mjs handover C:\Path\Outside\Repo\MLN-Backups
   ```
2. Store the strong interactive backup passphrase in an approved password manager (never in Git, scripts, `.atlas/`, or plain-text notes).
3. Independently verify the archive outside the checkout before rotating off-site copies:
   ```powershell
   node studio/recovery.mjs verify C:\Path\Outside\Repo\MLN-Backups\<archive-file>
   ```
4. Mirror the verified encrypted archive plus `.atlas/mission-004/checkpoint/` (`untracked/` + `*.patch` + `file-hashes.json`, which exclude `.env*`) to two owner-controlled destinations (e.g., encrypted hardware USB drive + owner's existing cloud storage account).

---

## 8. External Company Authorization & Operational Blockers

Public production deployment remains blocked until MLN provides written sign-off on all items in [COMPANY_INPUTS_REQUIRED.md](docs/silva/COMPANY_INPUTS_REQUIRED.md):
- Corporate naming consistency (*Modern Life Network Incorporated* vs *"Modern Life Solutions Inc."* packaging art)
- Signed-off VoltShield electrical specifications & datasheets (`30 uF`, `60 uF`, `120 uF` / `SilverVolt`, `GoldVolt`, `DiamondVolt`)
- Final package/device artwork approval & CardioVolt labeling claims
- Leadership/certificate/registration display permissions & verified contact inbox/phone/Facebook ownership
- Approved canonical HTTPS `.com` origin (`NEXT_PUBLIC_SITE_URL`), Cloudflare Pages account/DNS provisioning, and explicit launch authorization.
