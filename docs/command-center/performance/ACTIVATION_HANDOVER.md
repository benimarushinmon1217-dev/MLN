# PERFORMANCE & COMPATIBILITY ACTIVATION HANDOVER — MISSIONS 024–025

## 1. Handover Metadata
- **From:** POLARIS Product Refinement & Customer Experience Command Center (Mission `023` Closeout)
- **To:** MAIN / Cross-Command Performance & Compatibility Engineering (`024–025`)
- **Target Missions:** `024–025` (Provisional)
- **Trigger:** Separate explicit owner authorization (**STANDBY — NOT ACTIVATED**)
- **Date:** 2026-12-15

## 2. Executive Summary & Mission Objective
POLARIS (`021–023`) is locally closed and verified: dark-panel inquiry WCAG AA contrast & Messenger copy instructions, cross-page `ProductToolsNav` + shortlist navigation/feedback, `>= 44x44` px mobile header/footer touch targets (`<= 430px` with `0px` overflow at `320px`), full-cell interactive variant jump links, `404` recovery actions, Section `7.5` synthetic ATLAS content stress testing, and `TD-03` Studio keyboard/Escape/ARIA matrix coverage are in place. Missions `024–025` focus on strict bundle/media payload budgeting, main-thread TBT & hydration profiling on representative routes (especially `/` and product detail pages), cross-browser rendering verification, and Safari/iOS `.mp4` HTTP `Range` (`206 Partial Content`) edge-hosting compatibility (`RSK-03` / `TD-05`).

## 3. Verified Baseline Entering Missions `024–025`
- **Export Footprint (`PERF_FINAL.json`):** `193` files, `34,815,720` bytes (`+72,459 B` vs baseline `34,743,261 B`), CSS gzip `39,245 B` (`+263 B`), JS gzip `225,542 B` (`+4,104 B`), images `3,193,320 B` (`0` delta), videos `26,938,865 B` (`0` delta; largest asset `videos/mln-video-01-web.mp4` at `12,375,086 B`, within Cloudflare `25 MiB` file limit).
- **Lighthouse `13.8.0` Final Snapshot (`lighthouse-final.json`):** Accessibility `100` & Best Practices `100` across all 5 representative routes (`/`, `/products/`, `/products/electric-current-correctors/`, `/products/cardiovolt-food-supplement/`, `/search/`); CLS `<= 0.0061`; SEO `66` (intentional preview `noindex` headers). `/` Perf `66`/`69` (TBT `3,289`–`5,973ms`), `/products/` `94`/`87`, `/products/electric-current-correctors/` `99`/`96`, `/products/cardiovolt-food-supplement/` `70`/`77`, `/search/` `83`/`77`.
- **Runtime Dependencies:** Strictly `next`, `react`, `react-dom` (`0` added dependencies, `0` external font requests).

## 4. Authoritative Scope & Frozen Boundaries
- Respect **ATLAS Development Freeze Policy**: no new Studio features or layout changes (`DEF-01`–`DEF-17` remain authoritative).
- Respect **Pre-Launch Holding Mode**: no live cloud deployment, DNS cutover, or paid third-party optimization/monitoring SaaS.
- Respect `TD-01` CSS maintainability scope unless targeting measurable rendering/TBT improvements approved for `024–025`.

## 5. Protected Files & Operator Data Invariants
Never modify, stage, or commit the `32` protected local files tracked in `.atlas/mission-014c/PROTECTED_BASELINE.json` inside `D:\Ramoel\PORTFOLIO\MLN` (`codex/mln-premium-cinematic` @ `6fc17a3753611674b7b9e94549e66ff4b9cd8ba9`).

## 6. Relevant Architecture & Code Entry Points
- **Hero, 3D Stage & Kinetic Effects:** `src/components/home/hero-section.tsx`, `hero-product-showcase.tsx`, `src/components/ui/kinetic-geometry.tsx`, `scroll-effects.tsx`
- **Media & Video Playback:** `src/components/home/hero-mini-player.tsx`, `promo-video.tsx`, `src/content/video-collection.json`
- **CSS & Client Hydration Surface:** `src/app/globals.css`, `src/app/silva.css`, `src/components/silva/browser-state.ts`
- **Static Export & Edge Adapters:** `scripts/check-static-export.mjs`, `scripts/public-files.mjs`, `scripts/serve-static.mjs`, `studio/deployment-adapters.mjs`

## 7. Known Risks & Technical Debt (`RISK_REGISTER.md` & `TECHNICAL_DEBT.md`)
- `RSK-03` / `TD-05`: Cloudflare Workers Static Assets returns `200 OK` rather than `206 Partial Content` on HTTP `Range` requests for `.mp4` videos (critical for iOS/Safari video playback & seeking) unless routed via Worker Range proxy or deployed to Cloudflare Pages.
- `TD-01`: `src/app/globals.css` (`~39.2 KiB` gzipped) remains a deferred CSS maintainability/size item.
- `PERF-TBT`: Homepage TBT (`3.3s–6.0s` in local Lighthouse CLI) & `/products/cardiovolt-food-supplement/` variance under hydration/SVG motion warrant isolated CPU trace profiling in Mission `024`.

## 8. Security & Resilience Invariants to Preserve
Preserve all AEGIS (`serializeJsonLd`, `safeEqual`, `Sec-Fetch-Site`, Ed25519 attestation, Windows junction containment, zero `innerHTML`/`shell: true`) and SENTINEL (`lockState`, corrupt-ledger `409`, backup parity/key continuity, `workstation.mjs doctor`) controls without weakening any test assertions.

## 9. Specific Engineering Questions for Missions `024–025`
1. What main-thread work (kinetic SVG filters/observers, 3D stage hydration, or image decoding) drives homepage TBT variance (`3.3s–6.0s`), and can deferring/reducing initial main-thread tasks raise mobile `/` performance consistently without hurting UX?
2. Can compressed video assets (`mln-video-01-web.mp4` `12.4 MB`, `mln-video-02-web.mp4` `9.4 MB`, `mln-company-promo.mp4` `5.2 MB`) remain lightweight while guaranteeing clean slow-network poster rendering (`preload="metadata"` / low-bandwidth fallbacks)?
3. Verify offline/simulated Cloudflare Worker `Range` (`206 Partial Content`) header contract & cross-browser matrix (Chromium + WebKit/Firefox behavior where available locally).

## 10. Non-Goals & Prohibited Operations
- No unauthorized company copy/spec edits, no external staging deployment without owner approval, no paid CDN/monitoring services, and no runtime package bloat.

## 11. Required Verification Gates
All `RELEASE_GATES.md` Gate 1 checks + `32/32` `PROTECTED_BASELINE.json` invariants (`exit 0`) + multi-run Lighthouse comparison on consistent idle CPU conditions.

## 12. Workstation & Clean-Checkout Environment Notes
Branch an isolated worktree from the latest verified `origin/main` after explicit owner authorization:
`git worktree add ..\MLN-perf-024 -b codex/perf-024 origin/main`
Configure `ATLAS_TEST_FFMPEG` when running `npm test`, and leave `D:\Ramoel\PORTFOLIO\MLN` untouched.

## 13. Continuity & Reporting Deliverables
Publish Mission `024–025` reports (`docs/mission-024-report.md`, `docs/mission-025-report.md`), update `ENGINEERING_STATUS.md`, `MISSION_REGISTRY.md`, `TECHNICAL_DEBT.md`, `RISK_REGISTER.md`, and prepare Staff Operational Handover (`026–027`).

## 14. GitHub Traceability & Contribution Metrics
Open a dedicated tracking issue via `.github/ISSUE_TEMPLATE/engineering-mission.yml` (labels `governance,enhancement` or matching repo labels) before committing changes.
