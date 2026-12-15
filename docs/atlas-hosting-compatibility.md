# ATLAS Static Hosting Compatibility Report

**Candidate Target Architectures:** Cloudflare Workers Static Assets and Cloudflare Pages Free Tier (`wrangler.jsonc` models Workers Static Assets)
**Verification Status:** Authoritative limits checked against Cloudflare developer documentation (Dec 2026); `out/` measured locally (`VERIFIED_LOCALLY`); live edge HTTP behavior `DEFERRED_BY_AUTHORIZATION` to future separately authorized external staging validation (see [MASTER_ROADMAP.md](file:///D:/Ramoel/PORTFOLIO/MLN/docs/command-center/MASTER_ROADMAP.md)).

---

## 1. Actual Measured `out/` Export Profile (`2026-12-15`)

Measured directly via `npm run build:preview`, `npm run inspect:export -- --preview`, and `.atlas/mission-014/PROTECTED_BASELINE.json`:

| Metric | Measured Value | Provider Free-Tier Limit | Margin / Status |
| --- | --- | --- | --- |
| **Total exported files** | `192` files | `20,000` files per version/site | `0.96%` used (`PASS`) |
| **Public HTML pages** | `16` pages (all trailing-slash `index.html`) | N/A | Clean trailing-slash compatibility (`PASS`) |
| **Total export size** | `35,467,536` bytes (`~33.82 MiB`) | Unlimited static requests & bandwidth | Safe (`PASS`) |
| **Largest single file** | `videos/mln-video-01-web.mp4` (`12,375,086` B / `~11.80 MiB`) | `25 MiB` (`26,214,400` B) per file | `47.2%` of max file cap (`PASS`) |
| **2nd & 3rd largest files** | `mln-video-02-web.mp4` (`9,362,041` B), `mln-company-promo.mp4` (`5,201,738` B) | `25 MiB` per file | Safe (`PASS`) |
| **Gzipped JS / CSS** | JS `221,438` B / CSS `38,982` B | Clean budget | Safe (`PASS`) |
| **Required root artifacts** | `index.html`, `404.html`, `_headers`, `robots.txt`, `sitemap.xml` | Required by static hosting | All present (`PASS`) |
| **ATLAS / private leakage** | `0` files | Strictly prohibited | `0` leaks (`PASS`) |

---

## 2. Cloudflare Free-Tier Technical Verification

Based on Cloudflare documentation (`developers.cloudflare.com`):
- **Commercial Eligibility:** Both Cloudflare Workers Free plan and Cloudflare Pages Free plan allow commercial corporate websites without mandatory baseline fees.
- **Static Request Pricing & Egress:** Requests matching static assets are served **free and unlimited** with zero egress/bandwidth charges. Dynamic Worker compute is only consumed if `run_worker_first` or SSR Worker code is invoked (Free tier limit: `100,000` Worker requests/day Account-wide, `10 ms` CPU). MLN exports as pure static files (`output: "export"`), so Worker compute quota is `0` under default static routing.
- **Routing & Headers:** `assets: { html_handling: "auto-trailing-slash", not_found_handling: "404-page" }` in `wrangler.jsonc` matches Next.js `trailingSlash: true` directory indexes (`about/index.html` → `/about/`) and `404.html`, while `_headers` enforces CSP and `/downloads/*` `noindex` sandboxing.
- **Version Retention & Rollback:** Cloudflare Workers retains up to the **100 most recent versions** permanently (beyond 30-day rolling expiration) with CLI/dashboard rollback support (`wrangler rollback <versionId>`).

---

## 3. Documented Advisory: Video HTTP `Range` (`206 Partial Content`)

> [!IMPORTANT]
> Cloudflare Workers Static Assets documentation explicitly notes that requests carrying an HTTP `Range` header (sent by Safari/iOS/desktop video scrubbing) natively return `200 OK` with the full asset instead of `206 Partial Content` unless routed via a custom Worker proxy (`run_worker_first` + `env.ASSETS.fetch`) or evaluated on Cloudflare Pages.

`evaluateHostingCompatibility()` in `studio/deployment-adapters.mjs` automatically surfaces this advisory whenever `.mp4` / `.webm` files exist in a release candidate. Testing actual iOS Safari / desktop video scrubbing against a temporary preview target is deferred to future separately authorized external staging validation.

---

## 4. Compatibility Verdict

- **Automated checks (`evaluateHostingCompatibility`):** `VERIFIED_LOCALLY` (`PASS` on 192 files / max 11.80 MiB MP4).
- **Live edge headers, `_headers` evaluation, video `206` Range seeking, and provider rollback:** `DEFERRED_BY_AUTHORIZATION` to future separately authorized external staging validation.
