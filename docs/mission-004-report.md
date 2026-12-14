# MLN — Mission 004 Engineering Checkpoint, Permanent Regression Coverage & Controlled Refactoring Report

- **Date:** 2026-12-15 (UTC+8 local workspace timestamps: 2026-12-14 UTC)
- **Repository:** `benimarushinmon1217-dev/MLN` (`D:\Ramoel\PORTFOLIO\MLN`)
- **Branch / HEAD:** `codex/mln-premium-cinematic` / `987f9dd36c70fca8774a3da669c705350c6332e4`
- **Verdict:** **PASS** *(Recoverable checkpoint verified, permanent hero geometry + video-feed regression suite integrated into maintained verification, `-961` dead CSS lines removed across two visually verified batches with zero computed-style or hero/backview pixel differences, all `55/55` automated tests + FFmpeg checks + `288` browser layouts + `64` axe scans + compressed Lighthouse `98–100` passing; public production release remains blocked on external company sign-offs and Cloudflare Pages provisioning.)*

---

## 1. Engineering Checkpoint (Phase A)

- **Location:** `.atlas/mission-004/checkpoint/` (outside Git via `/.atlas/`)
- **Artifacts Recorded & Verified:**
  - `HEAD.txt` (`codex/mln-premium-cinematic`, `987f9dd36c70fca8774a3da669c705350c6332e4`)
  - `git-status.txt` (`git status --porcelain=v1 -uall --branch`)
  - `staged.patch` (`0` bytes — nothing staged)
  - `unstaged.patch` (`375,585` bytes — verified non-destructively via `git apply --check --reverse`, exit `0`)
  - `untracked-inventory.json` (`19` paths at checkpoint time: `16` source/doc/image paths copied into `untracked/`, `3` superseded `public/media/26cc4c2e5e*` photos explicitly excluded)
  - `file-hashes.json` (SHA-256 digests across all `51` modified tracked files and `16` copied untracked files, verified 100%)
  - `COMMIT_PLAN.md` (6-commit sequence + 1 held owner-sign-off content commit for owner authorization)
  - `RECOVERY.md` (step-by-step non-destructive recovery guide)
- **Secrets & Privacy Hygiene:** Zero `.env*` files, tokens, or personal `public/media/26cc4c2e5e*` photos were copied into the checkpoint.

---

## 2. Permanent Regression Coverage (Phase B)

- **Files Added / Updated:**
  - `scripts/verify-hero-video.mjs` *(new)* — exports `verifyHeroGeometry` and `verifyVideoFeed`, and runs standalone via `npm run verify:hero-video`
  - `package.json` — added `"verify:hero-video": "node scripts/verify-hero-video.mjs"`
  - `scripts/verify-browser.mjs` — replaced narrower 5-width dark-only geometry check with imported `verifyHeroGeometry` and `verifyVideoFeed` helpers, adding `heroGeometry` and `videoFeed` fields to `results.json`
- **Coverage Details:**
  - **`verifyHeroGeometry` (`24` combinations):** `[320, 375, 390, 430, 700, 701, 768, 1023, 1024, 1280, 1440, 1920]` × `["light", "dark"]`. Asserts zero horizontal overflow, no video-dock overlap with CTAs/3D viewer/preset controls/zoom controls, control placement below `.hero-product-stage__viewer`, zero control overlap, viewport containment, `>= 1280px` desktop caption fold containment, and `>= 16px` horizontal gutters on `/` footer, `/products/electric-current-correctors/`, and `/search/`.
  - **`verifyVideoFeed` (`2` motion modes):** `"no-preference"` (smooth scroll) and `"reduce"` (instant scroll) using deterministic state-based waits (`waitForClipSettled` checking `feed.scrollTop`, `<output aria-label="Video position">`, and 2 animation frames to detect `IntersectionObserver` bounce-back — zero arbitrary `waitForTimeout` calls). Tests initial state (`1 / 3`), native `video.controls` & muted `play()`/`pause()` across all 3 clips, modal close & reopen index reset (`1 / 3` + `scrollTop === 0`), rapid double-Next (`3 / 3` boundary), rapid double-Prev (`1 / 3` boundary), manual scroll sync (`2 / 3` -> `3 / 3`), `Escape` dismissal, and trigger focus restoration.
  - **Failure Diagnostics:** Saves `fail-hero-${width}-${theme}.png` or `fail-video-${motion}.png` plus serialized bounding rects / scroll diagnostics on failure.

---

## 3. CSS Investigation & Controlled Refactoring (Phases C & D)

### 3.1 Candidate Audit
- **`.hero-mini-player*` (`37` rules):** **Confirmed unused** — 0 matches across `src/`, `scripts/`, `tests/`, and `studio/` after `HeroVideoDock` (`.hero-video-dock` / `.hero-video-modal` / `.mln-video-feed`) replaced the legacy `<details>` mini-player.
- **`.hero-product-stage__back-*` (`134` rules):** **Confirmed unused** — 0 matches across `src/`, `scripts/`, `tests/`, and `studio/` (active 3D carton back face uses `.hero-product-stage__face--back` and `.reference-carton__back`).
- **Preserved Candidates (Deferred to Mission 005):** `.hero-product-stage__front-brand-*`, `.hero-product-stage__hanger*`, `.hero-product-stage__top-slot`, `.hero-product-stage__packshot`, `:root` / `@media` deduplication (`205` repeated contexts remain), and `@layer components` migration (`70` `!important` flags remain).

### 3.2 Before / After Quantitative Comparison (`src/app/globals.css`)

| Metric | Baseline (M003) | Batch 1 (`.hero-mini-player*`) | Final After Batch 2 (`__back-*`) | Net Change |
| --- | ---: | ---: | ---: | ---: |
| Lines | 8,109 | 7,866 | **7,148** | **-961** |
| Raw size (B) | 250,512 | — | **226,732** | **-23,780** |
| Exported CSS gzipped (B) | 41,835 | 41,076 | **38,598** | **-3,237** |
| Style rules | 1,670 | — | **1,499** | **-171** |
| Declarations | 5,168 | — | **4,627** | **-541** |
| Repeated selector+media contexts | 242 | — | **205** | **-37** |
| `!important` declarations | 70 | — | **70** | 0 |
| `@media` blocks / unique queries | 96 / 23 | — | **91 / 23** | -5 blocks |

### 3.3 Deterministic Visual & Computed-Style Verification (`sharp` RGBA Diff)

| Capture (`baseline` vs `batch2`) | Resolution | Diff Pixels | Diff % | Max Channel Delta | Notes |
| --- | --- | ---: | ---: | ---: | --- |
| `home-390-dark.png` | 390×844 | **0** | 0.0000% | 0 | Pixel-identical |
| `home-1440-dark.png` | 1440×900 | **0** | 0.0000% | 0 | Pixel-identical |
| `home-1440-light.png` | 1440×900 | **0** | 0.0000% | 0 | Pixel-identical |
| `home-1440-dark-backview.png` | 1440×900 | **0** | 0.0000% | 0 | 3D Back view pixel-identical |
| `products-1440-dark.png` | 1440×900 | **0** | 0.0000% | 0 | Pixel-identical |
| `detail-1440-light.png` | 1440×900 | 40,685 | 3.1393% | 39 | Subtle kinetic hero backdrop gradient timing only (`0` style diffs; visually inspected identical) |

Computed-style comparison across `10` key hero, 3D stage, and footer selectors at `1440×900` dark and `390×844` dark recorded **0** property or bounding-rect differences (`styleDiffsCount: 0`).

---

## 4. Asset Integrity & Future Safe GC Design (Phase E)

- **Orphaned Assets Reconfirmed Untouched:** `public/media/26cc4c2e5e*.webp` (`3` files, `113,112` bytes total) have `0` references in `src/`, `scripts/`, `tests/`, and `studio/`, and `0` matching files in `out/`.
- **Manifest Location:** `.atlas/mission-004/asset-cleanup-manifest.json` (contains exact paths, byte counts, mtimes, SHA-256 hashes, and owner-run `Remove-Item "public/media/26cc4c2e5e*"`). No assets were deleted.
- **Proposed Future Safe ATLAS GC Workflow:** Detailed in `docs/ENGINEERING_HANDOVER.md` §6.2 (`npm run studio:media-audit` dry-run scanning `approved.json`, active drafts, scheduled revisions, and local backup retention -> typed confirmation `PRUNE <N> FILES` -> `.atlas/trash/` quarantine; keep `installReferencedMedia()` strictly additive).

---

## 5. Performance Benchmark Comparison (Phase G)

Measured on rebuilt static `out/` using Lighthouse `13.8.0` / HeadlessChrome `159.0.0.0`, Moto G Power (2022) mobile simulation:

### Compressed 3-Trial Medians (`atlas-lighthouse.mjs --pages-compression`)

| Route | M003 Perf / LCP / TBT / Transfer | M004 Perf / LCP / TBT / Transfer | M004 FCP / SI / CLS | Delta Transfer |
| --- | --- | --- | --- | ---: |
| `/` | 99 / 1,383 ms / 84 ms / 1,396,381 B | **99 / 1,390 ms / 89 ms / 1,393,298 B** | 1,390 ms / 1,713 ms / 0.0000 | **-3,083 B** |
| `/products/` | 98 / 2,298 ms / 65 ms / 370,980 B | **98 / 2,293 ms / 48 ms / 367,882 B** | 1,222 ms / 1,225 ms / 0.0000 | **-3,098 B** |
| `/products/electric-current-correctors/` | 98 / 2,210 ms / 50 ms / 347,879 B | **98 / 2,229 ms / 63 ms / 344,795 B** | 1,226 ms / 1,226 ms / 0.0226 | **-3,084 B** |
| `/products/cardiovolt-food-supplement/` | 98 / 2,294 ms / 58 ms / 373,516 B | **98 / 2,291 ms / 50 ms / 370,426 B** | 1,224 ms / 1,224 ms / 0.0061 | **-3,090 B** |
| `/search/` | 100 / 1,220 ms / 58 ms / 318,116 B | **100 / 1,223 ms / 62 ms / 315,030 B** | 1,223 ms / 1,223 ms / 0.0000 | **-3,086 B** |

### Full 4-Category Pass (Uncompressed)

| Route | Perf | Accessibility | Best Practices | SEO *(Preview `noindex`)* |
| --- | ---: | ---: | ---: | ---: |
| `/` | 96 *(up from M003's 85)* | **100** | **100** | 66 |
| `/products/` | 97 | **100** | **100** | 66 |
| `/products/electric-current-correctors/` | 98 | **100** | **100** | 66 |
| `/products/cardiovolt-food-supplement/` | 98 | **100** | **100** | 66 |
| `/search/` | 98 | **100** | **100** | 66 |

*(JS export chunk gzipped size remained `216,352` B; CSS dropped `41,835 -> 38,598` B gzipped, accounting for the uniform ~3.1 KB transfer reduction across every route.)*

---

## 6. Final Verification Matrix (All Runs Post-Final-Code-Edit)

| Check | Command | Exit | Result | Evidence |
| --- | --- | ---: | --- | --- |
| ESLint | `npm run lint` | 0 | Clean | `.atlas/mission-004/logs/lint.log` |
| TypeScript | `npm run typecheck` | 0 | Clean (`next typegen && tsc --noEmit`) | `.atlas/mission-004/logs/typecheck.log` |
| Automated Suite | `ATLAS_TEST_FFMPEG=... npm test` | 0 | **55 / 55 passed, 0 skipped, 0 failed** | `.atlas/mission-004/logs/test.log` |
| Static Preview Build | `npm run build:preview` | 0 | `16` pages, `192` files, `35,446,110` B, CSS `38,598` B gz | `.atlas/mission-004/logs/build-preview.log` |
| Export Inspection | `npm run inspect:export -- --preview` | 0 | `16` pages, `0` sitemap URLs, `192` files | `.atlas/mission-004/logs/inspect-export.log` |
| HTTP Smoke | `npm run verify:http` | 0 | `16` direct pages, `4` indexes, `14` absent, `15` segments | `.atlas/mission-004/logs/verify-http.log` |
| Hero & Video Regression | `npm run verify:hero-video` | 0 | **24** geometry checks, **2** motion modes, **0** errors | `.atlas/mission-004/logs/verify-hero-video.log` |
| Full Browser QA | `npm run verify:browser` | 0 | **288** layouts, **64** axe scans, **0** violations, **0** errors | `.atlas/mission-004/logs/verify-browser.log` |
| Release Preview Gate | `ATLAS_TEST_FFMPEG=... npm run verify:release -- --preview` | 0 | Full lint + test + build + typecheck + HTTP smoke pass | `.atlas/mission-004/logs/verify-release-preview.log` |
| Dependency Security | `npm audit` / `npm ls --depth=0` | 0 | **0 vulnerabilities** | `.atlas/mission-004/logs/npm-audit.log` |
| Mobile Lighthouse (3× Comp) | `atlas-lighthouse.mjs --pages-compression` | 0 | **99 / 98 / 98 / 98 / 100** | `.atlas/mission-004/lighthouse-repo/metrics-extracted.json` |
| Mobile Lighthouse (4-Cat) | `m004-lh-4cat.mjs` | 0 | Accessibility **100**, Best Practices **100**, SEO **66** | `.atlas/mission-004/lighthouse-4cat/summary.json` |

---

## 7. Remaining Blockers & Next Mission

- **External Company Blockers (`docs/silva/COMPANY_INPUTS_REQUIRED.md`):** Corporate naming reconciliation (*Modern Life Network Incorporated* vs *"Modern Life Solutions Inc."* packaging art), signed-off VoltShield electrical specs/datasheets, packaging/CardioVolt claims approval, leadership/certificate/contact sign-off, approved HTTPS `.com` `NEXT_PUBLIC_SITE_URL`, and Cloudflare Pages / DNS authorization.
- **Recommended Mission 005:** Upon owner authorization, execute the staged multi-commit stack (`.atlas/mission-004/checkpoint/COMMIT_PLAN.md`), delete superseded `public/media/26cc4c2e5e*` assets, audit/remove the preserved CSS candidates (`.hero-product-stage__front-brand-*`, `__hanger*`, `__top-slot`, `__packshot`), and deduplicate remaining `:root`/`@media` CSS blocks.
