# MLN MISSION 025 REPORT — CROSS-BROWSER COMPATIBILITY, DEGRADED ENVIRONMENTS & PERFORMANCE REGRESSION PROTECTION

**Campaign:** VELOCITY (Missions `024–025`)
**Mission:** `025`
**Tracking Issue:** `benimarushinmon1217-dev/MLN#32`
**Branch / Worktree:** `codex/perf-025` (`D:\Ramoel\PORTFOLIO\MLN-perf-025`)
**Base Authoritative `origin/main`:** `52c41abc3754dff7b003f60d76bad47396c9b046` (PR `#31`, Mission `024`)
**Date:** `2026-12-15`
**Execution Status:** **COMPLETED LOCALLY — READY FOR MISSION 025 INTEGRATION**

---

## 1. Cross-Browser & Engine Compatibility Matrix

Tested cleanly against `npm run build:preview` (`out/` via `scripts/serve-static.mjs`) covering all `9` core routes + `/404`, responsive widths (`320`, `390`, `768`, `1440px`), 3D viewer presets/zoom, video modal (`playsInline`, `controls`, `poster`, next clip, `Escape`), theme/motion toggles, shortlist persistence, search filtering, and keyboard navigation:

| Platform / Engine | Classification | Version | Routes & Widths | Errors / Overflows | Verdict |
| --- | --- | --- | --- | --- | --- |
| Google Chrome (Win11) | Real desktop browser | `159.0.8154.59` | `9` routes + `404` / `320–1440px` | `0` errors / `0` overflows | **VERIFIED** |
| Microsoft Edge (Win11) | Real desktop browser | `159.0.4402.55` | `9` routes + `404` / `320–1440px` | `0` errors / `0` overflows | **VERIFIED** |
| Playwright Chromium | Browser engine | `160.0.8195.19` | `9` routes + `404` / `320–1440px` | `0` errors / `0` overflows | **VERIFIED** |
| Playwright Firefox | Browser engine | `162.0` | `9` routes + `404` / `320–1440px` | `0` errors / `0` overflows | **VERIFIED** |
| Playwright WebKit | Browser engine proxy | `27.2` | `9` routes + `404` / `320–1440px` | `0` errors / `0` overflows | **PARTIALLY VERIFIED** (Engine proxy only — NOT macOS/iOS Safari hardware certification) |
| Android Chrome (Hardware) | Physical mobile hardware | Unavailable | Not run on physical device | — | **NOT VERIFIED** |
| macOS Safari & iOS Safari | Physical Apple hardware | Unavailable | Not run on Apple hardware | — | **NOT VERIFIED** |

---

## 2. Confirmed Mobile Interaction Defect Caught & Resolved (`VEL-025-01`)

- **Symptom Caught During Multi-Iteration Matrix:** Navigating back to `/` at `390x844` caused `.hero-video-dock__trigger` clicks to be intercepted by `<div aria-hidden="true" class="hero-product-stage__orbit">` (below `1024px`, `.hero-product-stage__orbit`'s expanded box extended over the bottom edge of `.hero-video-dock__trigger` without `pointer-events: none;`).
- **Fix (`src/app/globals.css`):** Added `pointer-events: none;` to `.hero-product-stage__orbit` (consistent with `.hero-product-stage__halo`). CSS gzip impact: `+18 B` (`39,245 B → 39,263 B`).
- **Permanent Regression Coverage (`scripts/verify-hero-video.mjs`):** Added mobile `390x844` click test verifying `.hero-video-dock__trigger` opens `#hero-company-video-dialog` without pointer interception.

---

## 3. Constrained & Degraded Environment Verification

All conditions executed against the final static export (`Chrome 159`, local `serve-static.mjs`):
- **High DPR (`2x`, `3x`) at `320x640`:** `scrollWidth <= 320` (`0px` overflow), `0` pageerrors.
- **`6x` CPU + `500 kbps` / `300ms` RTT Slow Network:** `DOMContentLoaded` `4,320ms`; H1 and primary `/products/` CTA rendered visibly without blocking errors.
- **Interrupted `.mp4` / `.webp` Requests:** `0` uncaught `pageerror`s; core navigation, product copy, and dialog controls stayed usable.
- **Blocked `localStorage` (`SecurityError`) + Blocked Autoplay (`NotAllowedError`):** `0` pageerrors; theme toggle (`dark`), motion toggle (`paused`), and in-memory shortlist toggle (`Saved to shortlist`) remained operational for the active view (permanent check added to `scripts/verify-browser.mjs`).
- **`prefers-reduced-motion: reduce`:** Decorative hero SVG animations disabled cleanly.
- **`javaScriptEnabled: false` across all `9` core routes (`390x844` & `320x800`):** `0` elements hidden behind `is-reveal-pending`, `0` console/page errors, core copy and external Facebook contact link intact.

---

## 4. Safari / iOS Media Codec & HTTP `Range` Verification (`RSK-03` / `TD-05`)

- **FFprobe + Top-Level MP4 Box Inspection (FFmpeg `9.1`):**
  - `mln-company-promo.mp4` (`5,201,738 B`): H.264 High@3.0 (`yuv420p`, `640x368`) + AAC LC (`44,100 Hz`, stereo), `moov@48` before `mdat@23847` (`faststart = true`).
  - `mln-video-01-web.mp4` (`12,375,086 B`): H.264 Constrained Baseline@3.1 (`yuv420p`, `720x1280`) + AAC LC (`44,100 Hz`, stereo), `moov@32` before `mdat@43631` (`faststart = true`).
  - `mln-video-02-web.mp4` (`9,362,041 B`): H.264 Constrained Baseline@3.1 (`yuv420p`, `720x1280`) + AAC LC (`44,100 Hz`, stereo), `moov@32` before `mdat@26967` (`faststart = true`).
- **Local `serve-static.mjs` HTTP `Range` Verification:** All `3` exported `.mp4` assets returned `200 OK` on `HEAD`, `206 Partial Content` on `bytes=0-1` & `bytes=100000-165535`, `Accept-Ranges: bytes`, `Content-Type: video/mp4`, and `416` on out-of-bounds ranges (locked permanently into `scripts/smoke-release.mjs`).
- **Remaining Edge Status:** Source MP4 media and local static serving meet iOS/Safari prerequisites, while **Cloudflare Pages vs. Workers Static Assets live edge `206 Partial Content` behavior (`RSK-03` / `TD-05`) remains `DEFERRED`** until separately authorized external staging, and physical iOS/macOS Safari remains **`NOT VERIFIED`**.

---

## 5. Long-Session Stability & Resource Cleanup Drill (`20` Cycles)

Executed `20` consecutive full multi-route cycles (`/` 3D preset/zoom + video modal open/next/Escape + theme/motion toggles + viewport resize `1440 ↔ 390` + `/search/` query + `/products/electric-current-correctors/` shortlist toggle + `/products/compare/` diff toggle) via CDP `Performance.getMetrics`:
- **Active `<video>` Nodes After Modal Close:** `0` across all sampled iterations.
- **Errors:** `0` `pageerror`s and `0` unexpected `console.error`s across all `20` cycles.
- **Iteration Latency:** `6,594ms` (cycle 1) → `4,290ms` (2) → `3,990ms` (5) → `5,395ms` (10) → `5,356ms` (15) → `4,528ms` (20) — zero latency degradation.
- **DOM / Listeners / JS Heap:** Event listeners sawtooth-collected (`2,260` → `3,083` → GC drop `551` at cycle 10 → `1,907` at cycle 20); `JSHeapUsedSize` followed normal V8 GC/cache sawtooth (`16.33 MB` → `44.89 MB` → `37.83 MB` → `53.94 MB` → `66.22 MB` over `20` MPA loads). Note: a short `20`-iteration automated drill does not certify zero slow multi-hour heap growth.

---

## 6. Deterministic Performance Budgets (`npm run verify:budgets`)

Added `scripts/check-performance-budgets.mjs` (invoked cleanly inside `scripts/verify-release.mjs`) strictly separated from flaky absolute Lighthouse CI thresholds:
- Runtime dependencies strictly allowlisted: `next`, `react`, `react-dom` (`3 <= 3`).
- Exported gzipped JS: `226,105 B <= 250,000 B`.
- Exported gzipped CSS: `39,263 B <= 45,000 B`.
- Exported `images/` + `social/` PNGs: `4,035,025 B <= 4,194,304 B` (`4 MiB`).
- Exported `videos/*.mp4`: `26,938,865 B <= 30,000,000 B` (max single asset `12,375,086 B <= 25 MiB` Cloudflare limit).
- Zero initial `.mp4` network loads (`verify:hero-video`), zero external third-party requests & restricted `localStorage` resilience (`verify:browser`), directory HTML compression & multi-MP4 `206`/`416` Range (`smoke-release.mjs`).

---

## 7. Full Section 28 Final Verification Matrix (with `ATLAS_TEST_FFMPEG` Set)

| Command | Outcome / Measured Metrics |
| --- | --- |
| `npm run verify:release -- --preview` (includes `lint`, `test`, `build:preview`, `typecheck`, `verify:budgets`, `verify:http`) | **PASS (`exit 0`)** — `0` lint warnings/errors, `92/92` tests (`0` skips), `17` pages, `193` files, `34,817,286` B |
| `npm run inspect:export -- --preview` | **PASS (`exit 0`)** — `0` private leaks, `17` pages, `JS 226,105 B`, `CSS 39,263 B` |
| `npm run verify:hero-video` | **PASS (`exit 0`)** — `24` geometry checks, `2` motion modes, mobile `390x844` video trigger click, `0` errors |
| `npm run verify:browser` | **PASS (`exit 0`)** — `306` layouts, `68` Axe scans, `0` violations, `0` external requests, `localStorage` `SecurityError` pass |
| `npm run verify:studio-browser` | **PASS (`exit 0`)** — `21` scenarios, `11` Axe scans, `0` violations, `0` errors |
| `npm run studio:media-audit` | **PASS (`exit 0`)** — `0` orphans (read-only) |
| `npm audit --omit=dev` & `npm audit` | **PASS (`exit 0`)** — `0` vulnerabilities |
| `npm ls --depth=0` | **PASS (`exit 0`)** — clean lockfile tree, `0` added runtime dependencies |
| `node studio/workstation.mjs doctor` (isolated temp `MLN_ATLAS_STATE`) | **PASS (`exit 0`)** — `holdingMode: true`, `productionEnabled: false`, `ledgerHealthy: true`, `ffmpegConfigured: true` |

---

## 8. Governance Closeout & Next Phase (`026–027` STANDBY)

- Created `docs/command-center/performance/` (`CHARTER.md`, `PERFORMANCE_REGISTER.md`, `COMPATIBILITY_REGISTER.md`, `BENCHMARK_PROTOCOL.md`, `PERFORMANCE_BUDGETS.md`, `ACCEPTANCE_CRITERIA.md`, updated `ACTIVATION_HANDOVER.md`).
- Updated all `7` master Command Center docs (`MASTER_ROADMAP.md`, `ENGINEERING_STATUS.md`, `MISSION_REGISTRY.md`, `RISK_REGISTER.md`, `TECHNICAL_DEBT.md`, `ARCHITECTURE_DECISIONS.md`, `RELEASE_GATES.md`) reconciling `TD-01`, `TD-02`, `TD-05`, and `RSK-03`.
- Prepared Operational Handover (`docs/command-center/operations/ACTIVATION_HANDOVER.md`) covering all `16` prerequisites for Missions `026–027` (**STANDBY — NOT ACTIVATED**). Operational cost target (`PHP 600–2,000/yr` domain-only on free static tier) preserved with zero paid runtime dependencies or external services added.
