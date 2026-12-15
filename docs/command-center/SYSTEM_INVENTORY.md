# MLN SYSTEM INVENTORY

**Repository:** `D:\Ramoel\PORTFOLIO\MLN`
**Runtime Policy:** Public site is 100% static export (`out/`). ATLAS Studio runs strictly on loopback `127.0.0.1` for local content management.

---

## 1. Public Showroom (`src/`)

- **Framework:** Next.js App Router (`next.config.*`, static `output: "export"`, `trailingSlash: true`, `images: { unoptimized: true }`)
- **Content Source:** `src/content/approved.json`, `src/content/video-collection.json`, `src/content/schema.mjs`
- **Publication Policy & Site Build:** `src/lib/publication-policy.mjs`, `src/lib/site-build.mjs`
- **Routes (`app/`):** `/`, `/about/`, `/products/`, `/products/[slug]/`, `/services/`, `/bulletin/`, `/bulletin/[slug]/`, `/resources/`, `/resources/[slug]/`, `/contact/`, `/search/`, plus `404.html`
- **Interactive Modules (SILVA & APEX):** Hero stage & 3D viewer, video feed modal, product catalog/filters, comparison drawer, localStorage shortlist, search index

## 2. ATLAS Content Studio (`studio/`)

| Module | Responsibility |
| --- | --- |
| `studio/core.mjs` | Atomic JSON persistence, SHA-256 `digest()`, path helpers, URL safety, logging sanitization (`cleanLog`), `AtlasError` |
| `studio/server.mjs` | Loopback HTTP server (`127.0.0.1`), single-use token login, HttpOnly session cookies, Origin CSRF checks, API routing |
| `studio/drafts.mjs` | Draft persistence (`.atlas/draft.json`), base-digest conflict detection, revision checkpoints |
| `studio/publishing.mjs` | Selective review, approval, and application of draft changes to `src/content/approved.json` |
| `studio/media.mjs` & `studio/media-lifecycle.mjs` | Media ingestion/transcoding (FFmpeg/Sharp/ImageMagick), content reference audit, conservative fail-closed quarantine & restore |
| `studio/schedules.mjs` | Scheduled local publication jobs (`.atlas/schedules.json`) |
| `studio/backup.mjs` | Encrypted workstation backup archives (`.atlas/*.atlas`) and restore verification |
| `studio/production-bridge.mjs` | Pre-Launch Holding Mode state machine, immutable release candidates, tamper/staleness `verifyCandidate()`, operation lock |
| `studio/deployment-adapters.mjs` | `evaluateHostingCompatibility()`, `createSimulationAdapter()` (12 deploy / 3 rollback scenarios), `createCloudflareStaticAssetsAdapter()` (fail-closed `403` stub) |
| `studio/release-readiness.mjs` | Read-only preview vs production readiness evaluator |
| `studio/workstation.mjs` | CLI workstation diagnostics (`doctor`) and status reporting |
| `studio/commands.mjs` | Local verification/build command runner |
| `studio/ui/` | `index.html`, `studio.css`, `studio.js`, `editor.js`, `components.js`, `media-views.js` |

## 3. Build, Verification & Security Scripts (`scripts/`, `tests/`)

- **Build & Export Integrity:** `scripts/public-files.mjs`, `scripts/inspect-export.mjs`, `scripts/verify-http.mjs`, `scripts/verify-release.mjs`
- **Browser & Geometry Verification:** `scripts/verify-browser.mjs`, `scripts/verify-hero-video.mjs`, `scripts/verify-studio-browser.mjs`
- **Automated Test Suites (`tests/`):** `atlas-content.test.mjs`, `atlas-media.test.mjs`, `atlas-media-lifecycle.test.mjs`, `atlas-production-bridge.test.mjs`, `atlas-release-readiness.test.mjs`, `atlas-studio.test.mjs`, `atlas-workstation.test.mjs`, `silva-*.test.mjs`, `site-build.test.mjs`

## 4. Private & Uncommitted Operational Data (`.atlas/`, Owner Pending)

- **Pending Owner Content/Art:** `src/content/approved.json` + 9 files under `public/images/`
- **Draft-Only Public Media:** 3 `.webp` files in `public/media/` referenced by `.atlas/draft.json`
- **Quarantine Vault:** `.atlas/trash/mission-005/` (4 files + manifest)
- **Private Studio State:** `.atlas/draft.json`, `.atlas/config.json`, `.atlas/history.json`, `.atlas/production/`, `.atlas/mission-*`
