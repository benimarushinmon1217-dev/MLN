# 17 — Final local prelaunch readiness

**Inspection:** 2026-12-29 UTC

**Branch:** `codex/overnight-prelaunch-readiness`

**Implementation revision:** `0ae03f7ba801f3657a61ef99f3efff3b8603cd53`

**Base:** `origin/main` at `39ab5e2cc9cf41decf4b2a5676162198fceaaefa`

## Decision

**Local readiness: READY FOR OWNER REVIEW. Public launch: BLOCKED.** The local production-export checks and browser journeys passed. This does not authorize a staging upload, production publication, or Mission 030 activation.

## Changes in this readiness branch

- Kept the homepage carton view controls usable at narrow custom widths. The Angled, Front and Back choices occupy their own full-width row, with zoom controls below; they no longer collapse together. The layout also remains side by side at wider desktop widths.
- Fixed Product Finder's default and category results. It now includes product-family choices when no variant-specific filter is active, so VoltShield appears without first selecting a capacitance. A capacitance filter still returns the exact matching variant.
- Fixed a Windows Studio state-path edge case. Case-insensitive local `.atlas` paths now remain valid after `realpath` normalizes directory casing; arbitrary state paths inside the workspace remain rejected. Added a Windows casing regression.
- Added unit and browser regressions for Finder, the home calculator, current published bulletin and certificate behavior, and current navigation/gallery selectors.
- Left approved content, artwork, product specifications, `.atlas` state, Cloudflare, DNS, production and PR #53 unchanged.

## Verification evidence

| Check | Result |
| --- | --- |
| `npm run verify:release -- --preview` | Passed after all code fixes: 34 public tests + 122 ATLAS tests, 156 total, 0 failures, 0 skips. Lint, typecheck, preview build, static export, HTTP checks and budgets passed. FFmpeg 9.1 was available at the configured WinGet path; the media test did not skip. |
| Preview build | 17 pages, 242 files, 61,835,508 bytes. Preview sitemap has 0 URLs as configured. |
| Budgets | Runtime dependencies 4; JS gzip 414,327/450,000 bytes; CSS gzip 40,442/45,000; images 3,516,063/4,194,304; videos 53,856,330/60,000,000. |
| `npm run verify:browser` | Chromium 159.0.8154.113: 306 layouts, 70 Axe scans, 0 violations, 0 browser errors or assertion failures. |
| Customer-journey browser pass | 4 journey groups passed; no-JavaScript mobile navigation, keyboard focus, visitor discovery/details/compare/Finder/search, desktop navigation and 200% text reflow checked; 0 errors. |
| Updated `scripts/check-silva-browser.mjs` | 252 responsive checks across 14 routes, 9 widths and 2 themes; no overflow; 14 interaction groups passed; no issues. Covered search, menu keyboard behavior, Finder including invalid/reset inputs, calculator modes, compare, shortlist, gallery, contact, sharing, reduced motion, static paths and JavaScript-disabled content. |
| `npm run verify:search -- --preview` | Passed: 17 pages, 19 search entries, 2 products, 3 variants. |
| `npm run verify:studio-browser` | Fresh run passed after the Windows state-path fix: 22 scenarios, 11 accessibility scans, 0 violations, overflow or browser errors. Evidence was written outside the repository. |
| `node --test tests/atlas-workstation-reliability.test.mjs` | Passed: 7 tests, 0 failures, 0 skips, including the new Windows casing regression and loopback/recovery checks. |
| `npm run verify:marketing` | Passed: 23 labeled sample files and 5 documents. Test outputs were labeled and local; no publication occurred. |
| Focused mobile route check | 14 public routes returned 200 at 390×844, no horizontal overflow or browser errors, and 36/36 route images decoded. Calculator estimate/bill and video play/seek interactions passed. |
| `git diff --check` and targeted lint of updated SILVA browser script | Passed. |

The first Studio browser attempt reproduced the Windows casing rejection before UI scenarios began. After the focused correction, the same suite completed successfully. A default-boundary workstation test attempt was denied while creating its disposable node_modules junction; the authorized local rerun passed. No test was weakened to obtain these results.

### Visual evidence

- Mobile 390×844 product stage and separated controls: `C:\Users\Ramoel\.codex\visualizations\2026\12\18\01a289a4-06c7-7861-9cb6-59a598f61ff7\mln-readiness-evidence-20261229\targeted\hero-controls-mobile.png`
- Custom-width 1100 desktop layout: `C:\Users\Ramoel\.codex\visualizations\2026\12\18\01a289a4-06c7-7861-9cb6-59a598f61ff7\mln-readiness-evidence-20261229\browser\hero-custom-1100-after.png`
- Calculator mobile interaction: `C:\Users\Ramoel\.codex\visualizations\2026\12\18\01a289a4-06c7-7861-9cb6-59a598f61ff7\mln-readiness-evidence-20261229\silva-final\calculator-390-light.png`
- SILVA journey results: `C:\Users\Ramoel\.codex\visualizations\2026\12\18\01a289a4-06c7-7861-9cb6-59a598f61ff7\mln-readiness-evidence-20261229\silva-final\browser-report.json`
- Studio browser screenshots and reports: `C:\Users\Ramoel\.codex\visualizations\2026\12\18\01a289a4-06c7-7861-9cb6-59a598f61ff7\mln-readiness-evidence-20261229\studio-final`

The current main checkout remains at `39ab5e2cc9cf41decf4b2a5676162198fceaaefa`; its pre-existing untracked `.wrangler/` directory was preserved. The readiness branch has not been pushed or merged.

## Remaining gates

- **Owner/official action:** receive the pending official approval, then the owner can purchase and confirm the domain. The domain name and canonical host remain unset. Domain purchase, DNS, Cloudflare custom-domain configuration and production publishing are separate steps; none happened in this run.
- **Hosted acceptance:** no new preview or hosted tests were authorized or performed here. Cloudflare Access behavior, deployment identity, hosted video/range behavior and rollback availability need a separately authorized staging acceptance.
- **CPU compatibility:** sustained Cloudflare Free-plan headroom remains unproven. Prior samples were small and do not establish a reliable tail percentile. This remains a technical release gate.
- **Human/device checks:** physical iOS/Android/tablet coverage, assistive-technology review and final owner visual/content approval are not represented by these automated browser checks.
- **Release workflow:** Studio's approved local export path was not exercised against live Cloudflare. Local browser and export checks do not establish that a future live deployment is configured safely.
- **Governance:** PR #53 was not modified or merged; its current GitHub status was not rechecked in this local-only pass. Mission 030 was not activated and remains on standby.

## Next action

Review this branch locally. Once official domain approval and the domain decision arrive, confirm the intended canonical host and complete a separate staging configuration/acceptance plan. Keep production publication and Mission 030 gated on their own approvals and evidence.
