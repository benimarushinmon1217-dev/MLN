# 17 — Final local prelaunch readiness

**Inspection:** 2026-12-29 UTC

**Branch:** `codex/overnight-prelaunch-readiness`

**UI source revision:** `f7b2569e1584c6c39340d8138439bd6c05012e63` (latest source revision in this readiness branch)

**Final regression revision:** `178dff87056ca4655a8c57175fc9f29813377a02` (adds and verifies the homepage product-stage interaction check across standard and custom widths)

**Base:** `origin/main` at `39ab5e2cc9cf41decf4b2a5676162198fceaaefa`

## Decision

**Local readiness: READY FOR OWNER REVIEW. Public launch: BLOCKED.** The local production-export checks and browser journeys passed. This does not authorize a staging upload, production publication, or Mission 030 activation.

## Changes in this readiness branch

- Fixed custom-window carton control crowding. The earlier layout relied on viewport breakpoints, so a wide-but-resized browser could keep a narrow hero stage beside the copy while the view and zoom controls still tried to share one row. Stage-width-aware CSS now stacks the view presets and zoom controls into separate full-width rows when the stage itself is narrow, while retaining the side-by-side arrangement when there is room.
- Fixed Product Finder's default and category results. It now includes product-family choices when no variant-specific filter is active, so VoltShield appears without first selecting a capacitance. A capacitance filter still returns the exact matching variant.
- Tightened Bulletin Board vertical spacing after route screenshots showed dead air between the hero, leadership note and announcement feed. A targeted browser regression now checks these gaps at 390px and 1440px; measured hero-to-leadership spacing fell from 152px to 56px on mobile and 261px to 101px on desktop, while leadership-to-feed spacing fell from 96px to 24px and 160px to 40px.
- Removed the repeated Services-page hero description from the service-offerings intro. The hero description, all service details, pricing note and contact action remain; the new section intro now guides visitors into the list. Added mobile and desktop regression coverage.
- Fixed a Windows Studio state-path edge case. Case-insensitive local `.atlas` paths now remain valid after `realpath` normalizes directory casing; arbitrary state paths inside the workspace remain rejected. Added a Windows casing regression.
- Added unit and browser regressions for Finder, the home calculator, current published bulletin and certificate behavior, and current navigation/gallery selectors.
- Left approved content, artwork, product specifications, `.atlas` state, Cloudflare, DNS and production unchanged. PR #53 was not changed by this readiness work; its current external status is recorded below.

## Verification evidence

| Check | Result |
| --- | --- |
| `npm run verify:release -- --preview` | Passed on `f7b2569e1584c6c39340d8138439bd6c05012e63`: 34 public tests + 122 ATLAS tests, 156 total, 0 failures, 0 skips. Lint, typecheck, preview build, static export, HTTP checks and budgets passed. FFmpeg 9.1 was available at the configured WinGet path; the media test did not skip. |
| Preview build | 17 pages, 242 files, 61,835,235 bytes. Preview sitemap has 0 URLs as configured. |
| Budgets | Runtime dependencies 4; JS gzip 414,327/450,000 bytes; CSS gzip 40,449/45,000; images 3,516,063/4,194,304; videos 53,856,330/60,000,000. |
| `npm run verify:browser` | Chromium 159.0.8154.113 on the current export: 306 layouts, 70 Axe scans, 0 violations, 0 browser errors or assertion failures; 28 hero-geometry cases; video-feed checks passed with both no-preference and reduced-motion settings; 9 standard interaction groups; 0 problems. |
| Customer-journey browser pass | 4 journey groups passed; no-JavaScript mobile navigation, keyboard focus, visitor discovery/details/compare/Finder/search, desktop navigation and 200% text reflow checked; 0 errors. |
| Updated `scripts/check-silva-browser.mjs` | Fresh run passed: 306 responsive checks across all 17 exported routes (including all three bulletin detail pages), 9 standard widths and 2 themes; 34 Axe scans; zero overflow, accessibility violations or browser issues; 18 interaction groups passed. The stage-control regression also checked 11 widths (320, 375, 390, 430, 540, 768, 1024, 1100, 1280, 1440 and 1920px): view and zoom groups stayed in bounds without overlap; Front/Back/Angled state, 80%–250% zoom limits/reset, arrow rotation, Home reset and pointer drag worked. Each published bulletin detail also rendered with JavaScript disabled. Existing checks cover search, menu keyboard behavior, Finder including invalid/reset inputs, calculator modes, compare, shortlist, gallery, contact, sharing, reduced motion, static paths, Bulletin spacing and Services content. |
| Settled homepage media and custom-width stage | After normal viewport scrolling at 390px, 540px and 1100px, all 17 homepage images completed with nonzero natural width; zero page/request/non-document HTTP errors. Carton stayed fully framed and controls stayed separated with no horizontal overflow. The blank areas in full-page captures were lazy-load/`content-visibility:auto` screenshot artifacts; the images appeared when scrolled into view. |
| Product-stage measurements | At 390×844: carton 133×250px, view buttons 110px each, zoom controls below. At 540×900: carton 170×324px, view buttons 159px each. At 1100×900: carton 143×271px, view buttons 138px each. All boxes remained inside the stage. |
| `npm run verify:search -- --preview` | Passed: 17 pages, 19 search entries, 2 products, 3 variants. |
| `npm run verify:studio-browser` | Fresh run passed after the Windows state-path fix: 22 scenarios, 11 accessibility scans, 0 violations, overflow or browser errors. Evidence was written outside the repository. |
| `node --test tests/atlas-workstation-reliability.test.mjs` | Passed: 7 tests, 0 failures, 0 skips, including the new Windows casing regression and loopback/recovery checks. |
| `npm run verify:marketing` | Passed: 23 labeled sample files and 5 documents. Test outputs were labeled and local; no publication occurred. |
| Focused mobile route check | 14 public routes returned 200 at 390×844, no horizontal overflow or browser errors, and 36/36 route images decoded. Video play and seek passed. |
| Focused calculator browser check | On `/calculator/`, the default LED load at 4 hours/day returned 1.8 kWh/month, monthly-bill input returned 300 kWh, and invalid empty, over-24-hour and negative-bill values were rejected without a result. A 60 µF lookup returned GoldVolt 60 µF; 45 µF showed the documented no-exact-match guidance. No page errors. |
| Public resource downloads | `/resources/` returned 200 and shows the existing “Approved Resources Are Pending” empty state with Browse Products and Contact MLN actions. There are no approved downloadable items or `public/downloads/` directory, so file status, media type and downloaded bytes are **NOT VERIFIED**. Fixture-based export checks pass but do not prove a currently published download exists. |
| `git diff --check` and lint | Passed on the committed source and browser regression. |

The first Studio browser attempt reproduced the Windows casing rejection before UI scenarios began. After the focused correction, the same suite completed successfully. An initial restricted-shell test run hit Windows temporary symlink/Git-fixture restrictions and skipped two environment-dependent checks. The local rerun with FFmpeg configured and normal fixture access passed all 156 tests with zero failures and zero skips. No test was weakened to obtain these results.

### Visual evidence

- Services offerings section after removing the duplicate intro, captured at 390px and 1440px: `C:\Users\Ramoel\.codex\visualizations\2026\12\18\01a289a4-06c7-7861-9cb6-59a598f61ff7\mln-readiness-evidence-20261229\silva-all-routes-servicesfix\services-offerings-390.png` and `services-offerings-1440.png`.
- Latest responsive matrix and interaction results: `C:\Users\Ramoel\.codex\visualizations\2026\12\18\01a289a4-06c7-7861-9cb6-59a598f61ff7\mln-readiness-evidence-20261229\silva-all-routes-servicesfix\browser-report.json`.
- Mobile 390×844 product stage and separated controls: `C:\Users\Ramoel\.codex\visualizations\2026\12\18\01a289a4-06c7-7861-9cb6-59a598f61ff7\mln-readiness-evidence-20261229\targeted\hero-controls-mobile.png`
- Custom-width 1100 desktop layout: `C:\Users\Ramoel\.codex\visualizations\2026\12\18\01a289a4-06c7-7861-9cb6-59a598f61ff7\mln-readiness-evidence-20261229\browser\hero-custom-1100-after.png`
- Calculator mobile interaction: `C:\Users\Ramoel\.codex\visualizations\2026\12\18\01a289a4-06c7-7861-9cb6-59a598f61ff7\mln-readiness-evidence-20261229\silva-final\calculator-390-light.png`
- Full 17-route responsive/accessibility matrix: `C:\Users\Ramoel\.codex\visualizations\2026\12\18\01a289a4-06c7-7861-9cb6-59a598f61ff7\mln-readiness-evidence-20261229\silva-all-routes\browser-report.json`
- Bulletin spacing before/after captures at matched 390×844 and 1440×900 viewports: before, `C:\Users\Ramoel\.codex\visualizations\2026\12\18\01a289a4-06c7-7861-9cb6-59a598f61ff7\mln-readiness-evidence-20261229\browser\apex-dark-bulletin-390.png` and `apex-dark-bulletin-1440.png`; after, `C:\Users\Ramoel\.codex\visualizations\2026\12\18\01a289a4-06c7-7861-9cb6-59a598f61ff7\mln-readiness-evidence-20261229\silva-all-routes\bulletin-390-dark.png` and `bulletin-1440-dark.png` (light-theme captures are alongside the after screenshots).
- Custom-width stage captures: `C:\Users\Ramoel\.codex\visualizations\2026\12\18\01a289a4-06c7-7861-9cb6-59a598f61ff7\mln-readiness-evidence-20261229\silva-all-routes-servicesfix\hero-stage-540.png` and `hero-stage-1100.png`; both show the carton and separated controls at manually set widths. Earlier settled mobile-section screenshots remain in `C:\Users\Ramoel\.codex\visualizations\2026\12\18\01a289a4-06c7-7861-9cb6-59a598f61ff7\mln-readiness-evidence-20261229\browser`.
- SILVA journey results: `C:\Users\Ramoel\.codex\visualizations\2026\12\18\01a289a4-06c7-7861-9cb6-59a598f61ff7\mln-readiness-evidence-20261229\silva-final\browser-report.json`
- Studio browser screenshots and reports: `C:\Users\Ramoel\.codex\visualizations\2026\12\18\01a289a4-06c7-7861-9cb6-59a598f61ff7\mln-readiness-evidence-20261229\studio-final`

The current main checkout remains at `39ab5e2cc9cf41decf4b2a5676162198fceaaefa`; its pre-existing untracked `.wrangler/` directory was preserved. The readiness branch has not been pushed or merged.

## Read-only Cloudflare snapshot

Queried the connected MLN account with GET-only Cloudflare API calls at 2026-12-29 12:00 UTC. The recheck confirmed the project, latest deployment and Access policies below. No account setting, Access policy, deployment, DNS record, or billing setting was changed.

- `mln-staging` is a Git-connected Pages project for `benimarushinmon1217-dev/MLN`; production branch is `main`. Production deployments are enabled and preview deployments include all branches (`*`). A push to `main` can update the project's production deployment; a pushed feature branch can create a preview. This readiness branch remains local.
- Current canonical deployment remains `bd7140dc-0ab0-42e4-a2b5-77653a673f5d`, successful at `https://bd7140dc.mln-staging.pages.dev`, from commit `39ab5e2cc9cf41decf4b2a5676162198fceaaefa` at 2026-12-29 07:21:08 UTC. The 12:00 UTC read confirms `uses_functions: false`; the current canonical deployment is static-only. The project domain list contains only `mln-staging.pages.dev`; no custom domain is attached.
- The exact-host Access app (`mln-staging.pages.dev`) has an `MLN Staging Public Review` **bypass** policy including **everyone**, so that primary preview is publicly accessible. Its separate email allow policy does not make the primary host private while the bypass-everyone rule exists. The wildcard preview app (`*.mln-staging.pages.dev`) has an email allow policy and no bypass policy in the read result. No email addresses or account identities from policy selectors were recorded.
- The owner previously confirmed the account's Free plan. This API check did not query billing. No paid service was enabled or used.

The Pages project/configuration snapshot is not proof of current hosted browser behavior. Unauthenticated HEAD attempts from this machine could not resolve `mln-staging.pages.dev` (`curl` status `000`), including a repeat at 2026-12-29 11:34 UTC; the separate web fetcher also could not access it. No successful current-host request or hosted browser check occurred in this readiness run. The current canonical deployment is static-only (`uses_functions: false`). PR #53's merged release notes record authenticated hosted playback and seeking acceptance for its isolated preview; that is historical evidence for that preview, not a fresh check of the current canonical deployment. The merged release removed the Pages Range Function and treats MP4 Function Range handling and its CPU samples as no longer applicable release requirements. Do not claim current-host video behavior from this run or sustained CPU headroom from the older small sample. Confirm that the public-review bypass is intentional before treating this primary preview as private or attaching a future domain. Do not change it as part of this local readiness work.

## Remaining gates

- **Owner/official action:** receive the pending official approval, then the owner can purchase and confirm the domain. The domain name and canonical host remain unset. Domain purchase, DNS, Cloudflare custom-domain configuration and production publishing are separate steps; none happened in this run.
- **Hosted acceptance:** no successful site requests or new preview were performed here because local DNS resolution failed. The current canonical deployment identity and Access configuration were verified by read-only API, but current-host video playback and rollback availability were not tested. MP4 Range behavior through the removed Pages Function is not a gate for the merged static HLS release.
- **Resource Center:** the empty state is present and clear; the current approved content has no downloadable resource records, and `public/downloads/` is absent. Public file status, media type and downloaded bytes cannot be tested. If brochures or specification sheets should appear there, MLN must provide and approve the files and destinations; no replacement assets or claims were added.
- **CPU compatibility:** the old Pages Function CPU samples were small and do not establish sustained headroom. The current canonical deployment reports `uses_functions: false`, and PR #53's merged release notes remove the Function from the release path; therefore that Function CPU gate is not applicable to this static HLS deployment. If a Pages Function is reintroduced, measure it again before release.
- **Human/device checks:** physical iOS/Android/tablet coverage, assistive-technology review and final owner visual/content approval are not represented by these automated browser checks.
- **Release workflow:** Studio's approved local export path was not exercised against live Cloudflare. Current project auto-deploy settings make an accidental push consequential; local browser and export checks do not establish that a future live deployment is configured safely.
- **Governance:** read-only GitHub fetches at 12:00 UTC confirm PR #53 is merged/closed at `3b79d59a7d731e866f515ca890c9ab4f8f85d694`; that merge commit is an ancestor of current `origin/main` (`39ab5e2cc9cf41decf4b2a5676162198fceaaefa`). This readiness work did not modify the PR. Issue #52 remains open and its older Range/CPU description is stale relative to the merged release; an authorized maintainer should reconcile it separately. Current `main` reports no combined status entries or workflow runs through the connected GitHub read tools. The branch API reports no protection and no required-check enforcement; combined with automatic Pages deployment on `main`, any future push is consequential. No governance settings were changed. Mission 030 was not activated and remains on standby.

## Next action

Review this branch locally. Before linking a purchased domain, the owner should confirm that the exact-host `MLN Staging Public Review` bypass for everyone is intentional; the primary preview is currently public. After official domain approval and the domain decision arrive, confirm the canonical host and complete a separate staging configuration/acceptance plan. Keep production publication and Mission 030 gated on their own approvals and evidence.
