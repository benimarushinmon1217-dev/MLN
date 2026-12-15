# ATLAS 2.0 — UX & Quality Engineering Audit

**Mission:** MLN Mission 013 (`ATLAS 2.0`)
**Audit Date:** December 15, 2026
**Scope:** Full live operator experience discovery, functional debugging, information architecture redesign, and before/after verification of ATLAS Content Studio (`studio/` & `studio/ui/`) in `D:\Ramoel\PORTFOLIO\MLN`.

---

## 1. Executive Summary

Prior to Mission 013, ATLAS passed automated API and security tests (`61` initial repository tests) while still confronting operators with an intimidating, developer-centric interface (`19` top-level navigation items across `5` technical groups, `59` flat form controls on product editing, native `window.confirm()` dialogs, `"saved revision number modulo 12"` autosave slot arithmetic, and hidden required fields).

Running live Playwright browser discovery against `node studio/server.mjs` in an isolated workspace additionally surfaced functional bugs missed by API-only unit tests:
- **`DEF-02`**: Unregistered `GET /favicon.ico` route emitted `404` browser console errors.
- **`DEF-16`**: `GET /api/history` threw HTTP `409` inside non-Git workspaces, causing the entire **Review & publish** (`#publishing`) screen to fail loading.
- **`DEF-17`** *(discovered during Mission 013 live reload testing)*: In `studio/ui/studio.js`, `save()` overwrote `model = saved` after a successful background autosave, detaching mounted `editor()` field closures from live `model.content` so edits made *after* an autosave could silently fail to serialize into the next autosave.

Mission 013 transformed ATLAS into **ATLAS 2.0**, resolving all **17** cataloged defects (`DEF-01` through `DEF-17`) and restructuring navigation, forms, media management, validation, recovery, theme accessibility, and guidance around non-technical business tasks.

---

## 2. Live Discovery Methodology & Environment

- **Isolation Policy:** All state-changing browser discovery and verification ran inside disposable `os.tmpdir()` workspaces (`mln-studio-browser-*`) with synthetic drafts and fixture media. Zero real company content (`src/content/approved.json`, `public/images/*`) or Mission 005 quarantine assets (`.atlas/trash/mission-005/`) were modified.
- **Evidence Artifacts:**
  - BEFORE screenshots & telemetry: `.atlas/mission-013/before/before-overview.png`, `before-products.png`, `before-media.png`, `before-publishing.png`, `before-mobile.png`, and `discovery.json`.
  - AFTER screenshots & telemetry: `.atlas/mission-013/after/after-overview-light.png`, `after-overview-dark.png`, `after-overview-mobile-375.png`, `after-products-light.png`, `after-media-light.png`, `after-publishing-light.png`.

---

## 3. Information Architecture & Operator Journey Transformation

| Area | BEFORE (Legacy ATLAS) | AFTER (ATLAS 2.0) | Impact on Nontechnical Operator |
| --- | --- | --- | --- |
| **Navigation** | `19` items exposed simultaneously (`Home`, `Content`, `Website`, `Review`, `More tools`) | `3` operator-intent groups (`Workspace`, `Manage website`, `Help`) + collapsed `#mode-switch` (`Show advanced tools`) | Cuts routine menu items from 19 down to 11; prevents accidental opening of backup/Git diagnostics |
| **Overview (`#overview`)** | Passive 3-card blurb ignoring real draft state | Dismissible/reopenable Getting Started checklist + **5-step Lifecycle Stepper** + dynamic **Recommended next steps** + **Common tasks** quick grid | Operators immediately see unfinished drafts, validation errors, ready items, and pending schedules |
| **Save Visibility** | Inline text note buried near form bottom | Sticky header pill (`#global-save-status`: `Saved` / `Unsaved changes` / `Saving…` / `Save failed`) + form footer **"What happens next"** bar | Eliminates uncertainty over whether edits saved |
| **Forms (`studio/ui/editor.js`)** | `59` ungrouped controls on Products; hidden mandatory `categoryId`; `window.confirm()` on delete | Collapsible numbered `<details class="editor-section">` groups (`1. Basic information` open by default); auto-derived `categoryId`; visual image picker; inline validation banner; accessible modal `confirmDialog` | Prevents hidden-field validation errors and visual clutter |
| **Drafts & Recovery (`#drafts`)** | Required manual `"saved revision number modulo 12"` slot calculation under `#synchronization` | Dedicated `#drafts` screen listing modified items + timestamped **Autosave #N** checkpoints from `GET /api/drafts/checkpoints` with one-click recovery | Operators recover mistakes using human timestamps without modular arithmetic |
| **Media Library (`#media`)** | Long vertical rows, `"Asset to replace"` dropdown before new file input, zero search or visual grid | 1-step upload with `"Uploading…"` lock button, optional replace folded inside `<details>`, keyword search, filter pills (`All`, `Images`, `PDFs`, `Videos`, `Used on site`, `Unused`), Grid/List switcher, clipboard fallback input | Matches everyday file-manager mental models |
| **Review & Publish (`#publishing`)** | Crashed with `409` in non-Git test repos; cramped Git metadata | Resilient history loading, explicit separation of **1. Private drafts**, **2. Apply ready changes locally (`localhost:3000`)**, **3. Prepare release snapshot**, truncated validation alerts, zero technical crash | Clear separation between local preview, local approval, and public release |
| **Help & Accessibility** | Plain-text technical docs dump; light-only palette; `cursor: wait` on disabled buttons | Task-oriented `#help` cards + collapsible manual reader; Light & Dark `[data-theme="dark"]` palette passing WCAG 2.1 AA (`0` Axe violations); responsive mobile menu auto-collapse | Usable cleanly from `320px` phones to `1920px` desktops in Light or Dark mode |

---

## 4. Complete Defect & Usability Register (`DEF-01` – `DEF-17`)

| ID | Category | Severity | Root Cause | Resolution & Verification | Status |
| --- | --- | --- | --- | --- | --- |
| `DEF-01` | Functional Defect | P1 | `hashchange` aborted without showing error or preserving persistent save indicator across scroll | Caught `save()` error safely in `hashchange`, added `#global-save-status` header pill across all views | **Resolved** |
| `DEF-02` | Functional Defect | P2 | `studio/server.mjs` returned `404` for `/favicon.ico` | Added authenticated `GET /favicon.ico` (`public/favicon.ico` or `204`); verified `401` unauth / `204` auth + `0` browser console errors | **Resolved** |
| `DEF-03` | Functional + UX | P2 | `studio/ui/editor.js` used blocking `window.confirm()` on array item deletion | Replaced with accessible focus-restoring `confirmDialog` from `/components.js` | **Resolved** |
| `DEF-04` | Functional + UX | P2 | Media upload lacked busy state and placed Replace dropdown above primary file chooser | Created `studio/ui/media-views.js` with `"Uploading…"` disabled lock and folded replace control | **Resolved** |
| `DEF-05` | Usability (IA) | P1 | Flat 19-link sidebar mixed everyday authoring with workstation diagnostics | Grouped by intent + Progressive Disclosure `#mode-switch` (`Show advanced tools`) | **Resolved** |
| `DEF-06` | Functional + UX | P2 | `categoryId` required on new products was hidden in collapsed metadata and never auto-filled | Auto-derives `categoryId` slug from `category` in `editor.js` until manually overridden (`studio-qa` assertion verified `motor-run`) | **Resolved** |
| `DEF-07` | Usability (Workflow) | P1 | Review screen mixed draft state, local preview, approval, and Git metadata | Added `workflowStepper(3)`, clear 3-card layout, `"What happens next"` footer bar | **Resolved** |
| `DEF-08` | Usability (Dashboard) | P1 | `#overview` showed generic text unaware of drafts/validation/schedules | Wired live `jobs`, `releases`, `draft/validation`, `operator-readiness`, and `schedules` into Recommended Next Steps + Onboarding | **Resolved** |
| `DEF-09` | Usability (Forms) | P1 | Unstructured flat fields with raw schema identifiers | Added section-grouped collapsible panels, plain-language labels, contextual helper notes | **Resolved** |
| `DEF-10` | Visual / UX | P3 | `button:disabled { cursor: wait; }` rendered spinner cursor on all disabled controls | Fixed CSS: `button:disabled { cursor: not-allowed; }` and `wait` only inside `[aria-busy="true"]` | **Resolved** |
| `DEF-11` | Usability (Recovery) | P2 | Autosave recovery asked operators for `revision modulo 12` arithmetic | Implemented `listCheckpoints()` in `studio/drafts.mjs` + `GET /api/drafts/checkpoints` + `#drafts` hub (`verify:studio-browser` asserts no `modulo 12` text) | **Resolved** |
| `DEF-12` | Usability (Lifecycle) | P2 | Jargon-heavy lifecycle buttons and alert banners | Unified headings, tooltips, and plain-language summaries while preserving test/accessibility selectors | **Resolved** |
| `DEF-13` | Functional + UX | P1 | Schema validation errors appeared only late inside `#publishing` | Added `GET /api/draft/validation` and `.inline-validation` banner directly inside item editors (`verify:studio-browser` tested recovery) | **Resolved** |
| `DEF-14` | Accessibility / UX | P3 | Light-only palette | Added Light + Dark (`[data-theme="dark"]`) tokens, persisted `#theme-toggle`, verified `0` Axe contrast violations in both modes | **Resolved** |
| `DEF-15` | Usability (Search) | P2 | Collections lacked search/filter; initial async search raced with DOM reads | Added synchronous left-rail `.record-list-toolbar` search & review-status filter | **Resolved** |
| `DEF-16` | Functional Defect | P1 | `history()` in `studio/commands.mjs` failed with `409` on non-Git repos, breaking `#publishing` | Caught `git log` errors in `commands.mjs` returning `[]`; `#publishing` loads cleanly in temp non-Git repos | **Resolved** |
| `DEF-17` | **Functional Defect (Critical)** | **P1** | `save()` in `studio/ui/studio.js` assigned `model = saved` upon autosave completion, detaching live form-bound `model.content` closures from future edits | Changed `save()` to merge metadata (`revision`, `savedAt`, `base`, `baseDigest`) via `Object.assign`; verified post-autosave edit persistence across `page.reload()` | **Resolved** |

---

## 5. Before vs. After Verification Evidence

- **Studio Browser QA (`npm run verify:studio-browser`):** **19** scenarios passing, **8** Axe WCAG 2.1 AA scans across desktop/tablet/mobile/light/dark (**0** violations), **0** horizontal overflow across `320, 375, 390, 430, 768, 1024, 1280, 1440, 1920` px widths, **0** console errors, **0** page errors.
- **Mobile Navigation Fix Verification:** Visual inspection of `after-overview-mobile-375.png` during QA revealed `.rail-toggle` stayed open after narrowing from desktop; added automatic collapse on `<= 680px` navigation/media change and verified the clean mobile view via re-run & screenshot inspection.
