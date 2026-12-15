# POLARIS ACTIVATION HANDOVER — MISSIONS 021–023

## 1. Handover Metadata
- **From:** SENTINEL Resilience & Disaster Recovery Command Center (Mission `020` Closeout)
- **To:** POLARIS Product Refinement & Customer Experience Command Center
- **Target Missions:** `021–023` (Provisional)
- **Trigger:** Separate explicit owner authorization (POLARIS is **STANDBY — NOT ACTIVATED**)
- **Date:** 2026-12-15

## 2. Executive Summary & Mission Objective
SENTINEL (`018–020`) is closed: all `FM-01`–`FM-05` failure modes, dead-PID/truncated lock recovery, fail-closed corrupt ledger/state handling, encrypted `.atlas` full restore parity with Ed25519 key continuity (`SEC-01`), media quarantine tamper rollback, and degraded-host `workstation.mjs doctor` resilience have been implemented, drill-tested, and verified. POLARIS (`021–023`) is next in `MASTER_ROADMAP.md` to execute focused product refinement, customer conversion clarity across SILVA/APEX, WCAG 2.1 AA accessibility & keyboard-navigation polish, and non-structural Studio edge-case refinement while respecting the ATLAS Development Freeze Policy and Pre-Launch Holding Mode.

## 3. Verified Baseline Entering POLARIS
- **AEGIS & SENTINEL Reports:** `docs/mission-015-report.md` through `docs/mission-020-report.md`
- **Active Security & Resilience Suites:**
  - `tests/atlas-aegis-security.test.mjs`
  - `tests/atlas-aegis-attestation.test.mjs`
  - `tests/atlas-aegis-public-surface.test.mjs`
  - `tests/atlas-sentinel-resilience.test.mjs`
  - `tests/atlas-sentinel-recovery.test.mjs`
  - `tests/atlas-sentinel-degraded-host.test.mjs`
- **Holdings & Controls:** ATLAS Development Freeze Policy (`014-C`), Pre-Launch Holding Mode (`403` live lock), `32/32` protected files untouched in `D:\Ramoel\PORTFOLIO\MLN`.

## 4. Authoritative Scope & Frozen Boundaries
- Respect **ATLAS Development Freeze Policy**: do NOT redesign ATLAS 2.0's owner-accepted UI structure, navigation hierarchy, or workflow (`DEF-01`–`DEF-17` remain authoritative); restrict Studio UI changes to targeted keyboard-navigation, screen-reader announcement (`PQ-02`), and Playwright matrix (`TD-03`) refinements.
- Respect **Pre-Launch Holding Mode**: do NOT activate production hosting, purchase domains, or modify Cloudflare/Vercel configurations.
- Respect `TD-01` / `PQ-03` CSS deferral from Mission `005`: do NOT initiate speculative `src/app/globals.css` rewrites unless targeting an actual UI/accessibility bug.

## 5. Protected Files & Operator Data Invariants
Never modify, stage, or commit the `32` protected local files tracked in `.atlas/mission-014c/PROTECTED_BASELINE.json` (including the 10 owner-pending company/artwork files, 4 quarantined assets, 3 draft-only `public/media/` `.webp` files, and 15 private `.atlas/` state files).

## 6. Relevant Architecture & Code Entry Points
- **Public Showroom (SILVA/APEX):** `src/app/`, `src/components/home/` (`hero-section.tsx`, `hero-mini-player.tsx`), `src/components/products/`, `src/components/layout/`
- **Studio Accessibility & Playwright Verification:** `studio/ui/` (`index.html`, `studio.js`, `components.js`, `editor.js`, `media-views.js`, `studio.css`), `scripts/verify-studio-browser.mjs`
- **Public Browser & Geometry Verification:** `scripts/verify-browser.mjs`, `scripts/verify-release.mjs`
- **Quality & Debt Registers:** `docs/command-center/polaris/QUALITY_REGISTER.md`, `docs/command-center/TECHNICAL_DEBT.md`

## 7. Known Quality & Technical Debt Items (`QUALITY_REGISTER.md` & `TECHNICAL_DEBT.md`)
- `PQ-01`: Public Showroom (SILVA/APEX) responsive hero, 3D stage, video feed, shortlist, and comparison drawer (baseline passing `288` layout checks & `64` Axe scans).
- `PQ-02`: ATLAS 2.0 Studio UI owner-accepted UX — monitor and tighten keyboard navigation & screen-reader announcements without changing layout structure.
- `PQ-03` / `TD-01`: Public CSS maintainability in `src/app/globals.css` — deferred (`Low`); avoid speculative refactoring.
- `TD-03`: Expanded Studio UI Playwright accessibility & keyboard-trap matrix (`scripts/verify-studio-browser.mjs`) — **Medium priority in POLARIS (`021–023`)**.

## 8. Security & Resilience Invariants to Preserve
Preserve all AEGIS (`timingSafeEqual`, `Sec-Fetch-Site`, Ed25519 attestation, `assertRegularDirectory`, `regularFile`, `serializeJsonLd`, zero `innerHTML`/`shell: true`) and SENTINEL (`lockState`/`operation.lock` fail-closed `409`, corrupt ledger fail-closed checks, `rotateWorkstationKey()` continuity, degraded-host `workstation.mjs doctor`, quarantine SHA-256 verification) invariants.

## 9. Specific Engineering Questions for POLARIS (`021–023`)
1. Are all keyboard-only focus orders, Escape-key closings, ARIA live announcements, and contrast ratios in ATLAS Studio (`studio/ui/`) and public SILVA drawers/modals cleanly verified across desktop and mobile viewports (`TD-03`, `PQ-02`)?
2. Can SILVA product discovery, comparison, shortlist, and Facebook customer-conversion pathways be sharpened without introducing unapproved company copy or backend dependencies (`PQ-01`)?
3. Do reduced-motion and JavaScript-disabled static render paths remain 100% functional across all exported public routes (`verify:browser`)?

## 10. Non-Goals & Prohibited Operations
- No unauthorized company copy, specifications, contact details, or artwork changes (`src/content/approved.json` in `D:\Ramoel\PORTFOLIO\MLN` stays untouched).
- No ATLAS 2.0 structural redesigns (`013` UX remains accepted).
- No external hosting/DNS/CDN activation or paid services.

## 11. Required Verification Gates
All `RELEASE_GATES.md` Gate 1 checks (`npm run lint`, `npm run typecheck`, `npm test`, `npm run verify:release -- --preview`, `npm run verify:browser`, `npm run verify:studio-browser`, `npm audit --omit=dev`) + `docs/command-center/polaris/ACCEPTANCE_CRITERIA.md` (if added/updated) + `32/32` `PROTECTED_BASELINE.json` verification (`exit 0`).

## 12. Workstation & Clean-Checkout Environment Notes
Always branch an isolated worktree from the latest `origin/main` after owner authorization:
`git worktree add ..\MLN-polaris-021 -b codex/polaris-021 origin/main`
Follow the 12-step GitHub workflow in `AGENTS.md`/`CONTRIBUTING.md`, configure `ATLAS_TEST_FFMPEG` when running `npm test`, and leave `D:\Ramoel\PORTFOLIO\MLN` (`codex/mln-premium-cinematic`) untouched.

## 13. Continuity & Reporting Deliverables
Create Mission `021–023` reports (`docs/mission-021-report.md`, etc.), update `ENGINEERING_STATUS.md`, `MISSION_REGISTRY.md`, `polaris/QUALITY_REGISTER.md`, and `TECHNICAL_DEBT.md`, and prepare closeout continuity for Missions `024–030`.

## 14. GitHub Traceability & Contribution Metrics
Open a dedicated tracking issue via `.github/ISSUE_TEMPLATE/engineering-mission.yml` (labels `polaris,governance`) before committing any POLARIS changes.
