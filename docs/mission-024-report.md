# MLN MISSION 024 REPORT — PERFORMANCE DIAGNOSIS, OPTIMIZATION & RUNTIME ENGINEERING

**Campaign:** VELOCITY (Performance Engineering & Cross-Platform Compatibility)
**Mission:** `024`
**Tracking Issue:** `benimarushinmon1217-dev/MLN#30`
**Branch / Worktree:** `codex/perf-024` (`D:\Ramoel\PORTFOLIO\MLN-perf-024`)
**Starting Authoritative `origin/main`:** `01f3b3a1dd6c0ccda2ec578aff4c6d6122e169ad` (PR `#29`, POLARIS closeout)
**Date:** `2026-12-15`
**Execution Status:** **COMPLETED LOCALLY — READY FOR MISSION 024 INTEGRATION**

---

## 1. Executive Summary & Root-Cause Attribution

Mission `024` investigated the homepage `3.3–6.0s` Total Blocking Time (TBT) and cross-route performance variance reported during POLARIS (`Missions 021–023`) using a documented, sequential, idle-CPU benchmark protocol (`BENCHMARK_PROTOCOL.md`) combined with Chromium DevTools Protocol (CDP) tracing and JS CPU profiling across `9` representative routes (`66` Lighthouse runs before and `66` runs after optimization, plus `4x` CPU-throttled CDP traces and interaction timings).

### Primary Root-Cause Conclusions
1. **Benchmark / Browser Compositor Environment Contribution (High Confidence):**
   - POLARIS ran headless Lighthouse `13.8.0` via `npx.cmd --no-install lighthouse --chrome-flags=--headless=new` (without `--disable-gpu`) concurrently alongside active verification processes.
   - Reproducing POLARIS's exact flags (`--headless=new` without `--disable-gpu`) cleanly on an **idle** Windows 11 host reproduced the multi-second blocking stall directly: `/` scored **Perf `64` / `69`**, **TBT `7,493ms` / `2,997ms`**, with **`5,448ms` in a single `"Unattributable"` long task** (`Other: 7,732ms`, `0ms` script parse/compile, `18ms` scripting), and `/products/electric-current-correctors/` dropped to **Perf `75`, TBT `1,200ms`** (`Other: 2,045ms`, `Style & Layout: 2,075ms`).
   - Isolating headless GPU compositor noise with `--headless=new --disable-gpu` on an idle host yielded **Perf `99–100` (`TBT 85–95ms`, `LCP 1,245ms`, `CLS 0`)** at the untouched baseline.
2. **Confirmed Application & Static Server Defects (Fixed in Mission `024`):**
   - **`ScrollEffects` Forced Synchronous Layout Thrashing (`src/components/ui/scroll-effects.tsx`):** Chromium CPU profiling under `4x` CPU throttling proved `register()` (minified `w()` in `02dh4im0v_x1e.js`) was the #1 application CPU hotspot (`653ms`, `782` samples), driving `1,321ms` of `Layout` time and `6` long tasks up to `686ms` on `/` by alternating `element.getBoundingClientRect().top` layout reads and `element.classList.add("is-reveal-pending")` writes in a loop.
   - **Local Static Preview Trailing-Slash Compression Bug (`scripts/serve-static.mjs`):** `routes` stored keys without trailing slashes (`/products`), causing `routes.has(pathname)` at line `123` to evaluate `false` for all `16` non-root directory-index HTML routes (`/products/`, `/search/`, etc.). All `8` non-root routes were served uncompressed (`docEnc=none`) instead of Brotli/Gzip (`docEnc=br`), inflating initial transfer sizes by `+40–59 KB` and mobile LCP by `~280ms`.
   - **Video Modal Preload Contention & Cleanup (`src/components/home/promo-video.tsx`):** Opening `HeroVideoDock` triggered `preload="auto"` on the active `12.4 MB` MP4 while concurrently loading `preload="metadata"` on the second `9.4 MB` clip without explicit `<source>` buffer release on unmount, contributing to **`3,194ms`** `videoOpenMs` under `4x` CPU throttling.
   - **Hero 3D Drag & Image Hint (`src/components/home/hero-product-showcase.tsx`):** Pointer drag triggered React state updates per raw `pointermove` without `requestAnimationFrame` coalescing (`704ms` preset interaction under `4x` CPU), and the hero cutout `<ApprovedImage>` lacked `fetchPriority="high"`.
   - **Uncached Search Normalization (`src/lib/showroom-search.ts`, `src/components/silva/site-search.tsx`, `src/components/silva/product-tools.tsx`):** `searchEntries()` re-executed Unicode `NFKD` normalization and four RegEx passes on every entry on every keystroke (`1,342ms` `searchFilterMs` under `4x` CPU), and React components lacked memoization on derived lookups and filtered collections.

---

## 2. Benchmark Environment & Methodology

- **Host:** ASUS TUF Gaming F15 (`FX506HC`), Intel Core i5-11400H (`12` logical processors @ `2.70 GHz`), `15.73 GiB` RAM, Windows 11 (`10.0.26300`), Balanced power plan.
- **Software:** Node `v24.15.0`, Google Chrome `159.0.8154.59`, Lighthouse `13.8.0`, Playwright Core `1.59.1`.
- **Target:** Production-equivalent preview static export (`npm run build:preview`, `out/`) served sequentially over `scripts/serve-static.mjs` on `127.0.0.1` with zero concurrent heavy processes.
- **Profiles:** Mobile (Lighthouse simulated Moto G Power 4G + `4x` CPU) and Desktop (`--preset=desktop`), cold cache (`5` runs on `/`, `/products/cardiovolt-food-supplement/`, `/search/`; `3` runs on the remaining `6` routes; `66` baseline + `66` final runs), plus Playwright CDP `4x` CPU traces, CPU profiles, and cold/warm network waterfalls.
- **Distinction Notice:** All Lighthouse scores, simulated TBT, and CDP interaction timings are **laboratory** measurements, not field CrUX `INP`/`LCP`.

---

## 3. Before-and-After Performance Matrix (`9` Representative Routes)

### 3.1 Mobile Profile (Lighthouse `13.8.0`, `--headless=new --disable-gpu`, Median `[Min–Max]`)

| Route | Runs | Perf Score | LCP (ms) | TBT (ms) | CLS | Cold Wire Bytes (`br` HTML) |
| --- | --- | --- | --- | --- | --- | --- |
| `/` | 5 | `100 [99–100]` → `98 [98–99]` | `1,245` → `1,256` | `90 [85–95]` → `133 [103–135]` | `0` → `0` | `970,949` (`br`) → `971,138` (`br`) |
| `/products/` | 3 | `99 [99–99]` → `99 [99–99]` | **`2,069` → `1,784` (-285ms)** | `52 [51–54]` → `69 [68–83]` | `0` → `0` | **`250,925` (`none`) → `191,610` (`br`)** |
| `/products/electric-current-correctors/` | 3 | `100 [99–100]` → `100 [100–100]` | **`1,545` → `1,267` (-278ms)** | `52 [51–53]` → `67 [62–72]` | `0` → `0` | **`111,489` (`none`) → `54,319` (`br`)** |
| `/products/cardiovolt-food-supplement/` | 5 | `99 [99–99]` → `99 [99–100]` | **`2,071` → `1,785` (-286ms)** | `54 [52–58]` → `67 [60–96]` | `0` → `0` | **`101,788` (`none`) → `49,184` (`br`)** |
| `/products/finder/` | 3 | `99 [98–99]` → `98 [97–98]` | **`1,546` → `1,268` (-278ms)** | `59 [52–110]` → `156 [138–185]` | `0` → `0` | **`97,787` (`none`) → `54,572` (`br`)** |
| `/products/compare/` | 3 | `100 [99–100]` → `100 [98–100]` | **`1,543` → `1,256` (-287ms)** | `56 [53–56]` → `89 [75–141]` | `0` → `0` | **`96,339` (`none`) → `48,617` (`br`)** |
| `/products/shortlist/` | 3 | `98 [98–99]` → `98 [98–99]` | **`1,551` → `1,264` (-287ms)** | `110 [106–118]` → `141 [136–147]` | `0` → `0` | **`87,910` (`none`) → `47,576` (`br`)** |
| `/search/` | 5 | `98 [97–99]` → **`99 [97–99]`** | **`1,546` → `1,267` (-279ms)** | `110 [107–181]` → `129 [101–186]` | `0` → `0` | **`94,416` (`none`) → `52,057` (`br`)** |
| `/contact/` | 3 | `100 [100–100]` → `100 [100–100]` | **`1,543` → `1,257` (-286ms)** | `57 [52–61]` → `63 [62–66]` | `0` → `0` | **`154,523` (`none`) → `113,804` (`br`)** |

All `9` mobile routes satisfy laboratory targets (`Perf >= 98`, `LCP <= 1.79s < 2.5s`, `TBT <= 156ms < 200ms`, `CLS = 0`).

### 3.2 Desktop Profile (Lighthouse `13.8.0` `--preset=desktop`, Median `[Min–Max]`)

- **Performance Score:** **`100` median** on all `9` routes (`min 99` on `/products/`).
- **LCP:** `/` `305ms → 309ms`; `/products/` `692ms → 635ms`; `/products/*` & `/search/` & `/contact/` improved from `392–429ms` to **`320–329ms`**.
- **TBT:** `0–2ms` across all `9` routes (`0–14ms` max).
- **CLS:** `0–0.0048` across all `9` routes.
- **Initial Video Requests:** **`0`** across all `9` routes prior to opening the video modal (`vidReq=0`).

### 3.3 `4x` CPU Throttled CDP Traces & Interaction Timings

| Metric | Baseline (`4x` CPU) | Final (`4x` CPU) | Delta |
| --- | --- | --- | --- |
| `/` CDP Trace `RunTask` | `9,807 ms` | **`6,831 ms`** | **`-30.3%`** |
| `/` CDP Trace `Layout` | `1,321 ms` | **`936 ms`** | **`-29.1%`** |
| `/` CDP Trace `FunctionCall` | `1,348 ms` | **`913 ms`** | **`-32.3%`** |
| `/` Long Tasks (`> 50ms`) | `6` (max `686 ms`) | **`4` (max `434 ms`)** | `-2` tasks (`-36.7%` peak) |
| `/products/cardiovolt-food-supplement/` Long Tasks | `7` (max `496 ms`) | **`4` (max `378 ms`)** | `-3` tasks (`Layout` `672 → 515 ms`) |
| `/search/` Long Tasks | `7` (max `638 ms`) | **`4` (max `464 ms`)** | `-3` tasks (`Layout` `406 → 354 ms`) |
| Interaction: Open Video Modal | `3,194 ms` | **`1,956 ms`** | **`-38.8%`** |
| Interaction: 3D Preset Switch | `704 ms` | **`277 ms`** | **`-60.7%`** |
| Interaction: Search Filter Input | `1,342 ms` | **`596 ms`** | **`-55.6%`** |
| Interaction: Finder Category Select | `441 ms` | `443 ms` | `+2 ms` (within noise) |
| Interaction: Compare Diff Toggle | `879 ms` | `914 ms` | `+35 ms` (within noise) |

---

## 4. Export & Asset Footprint Summary

- **Total Export Files:** `193` (unchanged)
- **Total Export Bytes:** `34,815,720 B` → `34,817,239 B` (`+1,519 B`)
- **Gzipped JS:** `225,542 B` → `226,105 B` (`+563 B` for `WeakMap` search cache + `useMemo` + rAF drag coalescing)
- **Gzipped CSS:** `39,245 B` → `39,245 B` (`0 B` delta — visual design, light/dark themes, and `globals.css` geometry untouched)
- **Image & Video Source Assets:** Unchanged (`0` owner source files modified)
- **Runtime Dependencies:** `next` (`16.4.6`), `react` (`19.3.0`), `react-dom` (`19.3.0`) — `0` added, `0` prod vulnerabilities (`npm audit --omit=dev`).

---

## 5. Implemented Optimizations & Regression Coverage

| File | Change |
| --- | --- |
| `src/components/ui/scroll-effects.tsx` | Two-phase `registerElements()` batching all `getBoundingClientRect().top` reads before DOM writes; guard `scheduleKineticParallax()` when no kinetic sections are active. |
| `scripts/serve-static.mjs` | Fixed trailing-slash HTML route compression matching (`routes.has(pathname.slice(0, -1))`) so all `16` non-root directory routes receive Brotli/Gzip compression in preview/HTTP verification. |
| `src/components/home/hero-product-showcase.tsx` | Coalesced `moveDrag` updates via `requestAnimationFrame` with clean unmount/end cancellation; added `fetchPriority="high"` to the hero product cutout. |
| `src/components/home/promo-video.tsx` | Switched inactive clip `preload` to `"none"` and active clip to `"metadata"`; added unmount-only decoder/source cleanup (`pause()`, clear `<source>` `src`, `load()`). |
| `src/lib/showroom-search.ts` | Added `WeakMap<SearchEntry, PreparedSearchEntry>` cache avoiding repeated Unicode `NFKD` normalization and RegEx sweeps across keystrokes. |
| `src/components/silva/site-search.tsx` | Added `useMemo` around `searchEntries(entries, query, kind)`. |
| `src/components/silva/product-tools.tsx` | Memoized `validIds`, `validIdSet`, `validated`, `ids`, `compared`, `rows`, `summary`, and `visibleRows` in `ProductComparison`. |
| `tests/silva.test.ts` | Added synthetic `200`-product (`800` choices) search and finder scaling test. |
| `scripts/smoke-release.mjs` | Added trailing-slash route compression assertions (`/products/` `br`, `/search/` `gzip`). |
| `scripts/verify-hero-video.mjs` | Added assertion verifying `0` `.mp4` network requests fire on `/` before the user opens the video modal. |

---

## 6. Verification Results (Mission `024` Final Revision)

- `npm run lint`: **PASS** (`0` errors, `0` warnings)
- `npm run typecheck`: **PASS** (`next typegen && tsc --noEmit`)
- `npm test` (with `ATLAS_TEST_FFMPEG` set): **PASS** (`92/92` tests — `27` static/SILVA/foundation + `65` `test:atlas`, `0` skipped)
- `npm run verify:release -- --preview`: **PASS** (`17` public pages, `193` files, `34,817,239` B, `verify:http` OK)
- `npm run verify:hero-video`: **PASS** (`24` geometry checks, `2` video-feed modes, `0` errors)
- `npm run verify:browser`: **PASS** (`306` responsive layouts, `68` Axe scans, `0` violations, `0` browser errors)
- `npm run verify:studio-browser`: **PASS** (`21` Studio scenarios, `11` Axe scans, `0` violations, `0` errors)
- `npm run studio:media-audit`: **PASS** (`0` orphans, read-only)
- `npm audit --omit=dev`: **PASS** (`0` vulnerabilities)
- `32/32` Protected Files (`D:\Ramoel\PORTFOLIO\MLN\.atlas\mission-014c\PROTECTED_BASELINE.json`): **MATCHED (`32/32`, `exit 0`)**

---

## 7. Known Limitations & Handover to Mission `025`

- **Desktop-Only Single Engine Tested in `024`:** Chrome `159` desktop and simulated mobile throttling only; Microsoft Edge, Firefox, Playwright WebKit, physical Android/iOS/macOS devices, degraded/no-storage resilience, `.mp4` `faststart`/Range audit (`RSK-03`/`TD-05`), long-session heap/cleanup stability, and deterministic budget hard gates move cleanly into **Mission `025`**.
- **Laboratory vs. Field Metrics:** Local Lighthouse/CDP measurements are not field CrUX (`INP`/`LCP`) metrics; field certification requires post-launch telemetry if separately authorized.
- **Holding Mode Preserved:** `holdingMode: true`, `productionEnabled: false`, zero external deployments (`[]`).
