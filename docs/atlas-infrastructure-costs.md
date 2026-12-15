# ATLAS Infrastructure Cost & Budget Compliance

**Target Budget:** **PHP 600 – PHP 2,000 / year** (Domain registration/renewal only; zero mandatory recurring hosting, CMS, or server fees)
**Verification:** Static export size/file-count compliance verified locally (`npm run inspect:export -- --preview`, `npm ls --depth=0`, zero paid runtime dependencies added).

---

## 1. Complete Infrastructure Inventory

| Component | Classification | Annual Recurring Cost | Notes / Reference |
| --- | --- | --- | --- |
| **ATLAS Content Studio** | Existing local infrastructure | **PHP 0** | Runs locally on company workstation via Node.js (`v24.15.0`) + FFmpeg |
| **MLN Public Domain (`.com` / corporate domain)** | **Required domain expense** *(deferred to Mission 015/016)* | **PHP 600–2,000 target** | Only expected mandatory external recurring fee once purchased by MLN |
| **Static Website Hosting (Cloudflare Workers Static Assets / Pages Free Tier)** | Free hosting dependency *(deferred activation)* | **PHP 0** within free tier | `192` files (`<1%` of `20,000` cap), max file `11.80 MiB` (`<48%` of `25 MiB` cap), unlimited free static bandwidth |
| **SSL / HTTPS Certificate** | Free hosting dependency (Edge TLS) | **PHP 0** | Included automatically on Cloudflare Universal SSL for custom domains |
| **Encrypted Workstation Backups** | Existing local / removable storage | **PHP 0** | Uses existing `.atlas` archives + company-owned USB/local drive |
| **Paid CMS / Cloud DB / VPS / Auth / AI / CDN Add-ons** | **Eliminated — Not Required** | **PHP 0** | Explicitly excluded by MLN static-export architecture |
| **External Web Analytics / Forms / Paid Monitoring** | Optional paid or free future add-on | Optional | Not required; Facebook conversion links work natively in static HTML |

*(Note: Normal business utilities such as office electricity, internet service, workstation hardware ownership, and optional software maintenance labor are outside cloud hosting expenditure.)*

---

## 2. Potential Future Cost Triggers (Documented Risks)

Hosting stays at **PHP 0** *provided free-tier terms remain active and MLN stays within provider limits*:
1. **Individual asset > 25 MiB:** Any MP4 or ZIP download above `25 MiB` is blocked (`evaluateHostingCompatibility`). *Mitigation:* `prepareMovie()` caps encoded MP4s below `25 MiB`, and downloads/brochures should remain compact PDFs.
2. **Total files > 20,000:** Extremely large multi-thousand SKU catalogs would exceed free-tier per-version file counts. Current MLN catalog (`192` files) has >100x headroom.
3. **Exceeding Worker compute quota (100k req/day) if SSR or video-range proxy added:** Pure static serving does not consume Worker compute; if Mission 015 introduces a Worker `Range` header handler on `/videos/*`, high concurrent video traffic would count only `/videos/*` requests toward the 100k/day free Worker limit.
4. **Provider Terms Change:** Free plans are never permanently contractually guaranteed forever. Because `out/` is a pure static directory of HTML/JS/CSS/media with zero vendor lock-in, MLN can switch to another static host anytime with zero application rewrite.
