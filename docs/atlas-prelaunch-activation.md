# ATLAS Pre-Launch Activation Checklist (For Future Separately Authorized External Staging & Launch Missions)

> [!IMPORTANT]
> **Roadmap Supersession Notice (Mission 014-C):** The original Mission 014 proposal assigned external staging to Mission 015 and public launch to Mission 016. That assignment is **superseded** by [MASTER_ROADMAP.md](file:///D:/Ramoel/PORTFOLIO/MLN/docs/command-center/MASTER_ROADMAP.md): Missions `015–017` are assigned to **AEGIS** (cybersecurity), `018–020` to **SENTINEL** (resilience), `021–023` to **POLARIS** (product refinement), `024–030` to performance/handover/audit/RC consolidation, and external staging/launch remain **future separately authorized missions**.

> [!NOTE]
> **DO NOT EXECUTE WITHOUT EXPLICIT OWNER AUTHORIZATION.** MLN is intentionally in **Pre-Launch Holding Mode**. Studio remains fully operational locally without a domain, hosting account, or internet access.

Use this step-by-step checklist only when the project owner formally authorizes future external staging validation and public launch:

---

## Stage 1 — External Account & Domain Prerequisites (Owner Action)
1. **Company Hosting Account:** Create a company-owned Cloudflare account (not tied to a personal developer account). Enable 2FA and store recovery codes in MLN's company password vault.
2. **Verify Provider Free-Tier Terms:** Re-check current Cloudflare Workers Static Assets / Pages Free Plan terms, file limits (`25 MiB` / `20,000` files), and commercial usage rules before binding custom domains.
3. **Domain Registration:** Purchase/register the approved MLN corporate domain within the `PHP 600–2,000/yr` target budget under MLN legal ownership.
4. **Company Content & Legal Sign-Off:** Finalize company review of `src/content/approved.json` (brand claims, VoltShield technical specifications, CardioVolt disclosures, contact phone/Facebook details) and approved imagery under `public/images/`.

## Stage 2 — Mission 015 (Controlled External Staging Validation)
5. **Scoped API Token:** Generate a minimal-scope Cloudflare API token restricted to the company account & staging project; inject strictly via workstation environment (`ATLAS_CF_API_TOKEN`) — never save in repo files or `.atlas/config.json`.
6. **Non-Production Preview Deployment:** Deploy a candidate `out/` export to a non-indexed preview worker/Pages project (`mln-staging` with `noindex` headers verified).
7. **Live Edge & Video `Range` Verification:**
   - Confirm `_headers` (CSP, `X-Frame-Options`, `X-Content-Type-Options`, `/downloads/*` sandbox) are applied on edge responses.
   - Verify `.mp4` playback & scrubbing in Safari/iOS/Chromium (`206 Partial Content` vs `200 OK` Range handling; confirm whether Pages vs Worker Range middleware is preferable).
   - Verify trailing-slash directory URLs (`/about/`, `/products/.../`) and custom `404.html`.
8. **Live Provider Rollback Drill:** Deploy candidate A → candidate B → execute `wrangler rollback` → verify live digest returns cleanly to candidate A.

## Stage 3 — Mission 016 (Official Launch & Corporate Handover)
9. **Production Origin & Build:** Set approved `.com` HTTPS origin in workstation config / `NEXT_PUBLIC_SITE_URL` (`npm run build:release` enabling public `robots.txt` + `sitemap.xml`), verify candidate locally.
10. **DNS & HTTPS Cutover:** Connect company domain DNS and confirm automatic Edge SSL (`HTTPS`).
11. **Owner Launch Authorization & Handover:** Record formal approval decision, execute production publish, verify live routes via `verifyLive()`, run final encrypted corporate handover backup onto physical company media, and transfer workstation operations to designated MLN staff.
