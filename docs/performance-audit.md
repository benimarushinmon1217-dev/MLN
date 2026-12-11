# Static showroom performance and browser audit

**December 11, 2026, Asia/Manila**

Compared a copy of the preexisting out/ directory against the final production export. The interrupted source did not build, so the existing export is the runtime reference and its source revision is unknown. Both samples used the same loopback static host implementation and Lighthouse 13.8.0 mobile simulation in headless Chrome 159 on Windows. Each route ran twice at 412 × 823 with 150 ms simulated RTT, 1,638 kbps throughput, and 4× CPU slowdown. Ranges show both samples. These are lab results.

| Page | Export | Performance | Accessibility | Best practices | SEO | LCP (ms) | CLS | TBT (ms) |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| Home | Existing export | 67–75 | 96 | 96 | 100 | 9,763–9,768 | 0.0000 | 90–328 |
| Home | Final | 88–92 | 100 | 100 | 100 | 3,087–3,095 | 0.0000–0.0029 | 160–283 |
| About | Existing export | 100 | 96 | 96 | 100 | 1,209–1,210 | 0.0003 | 58–69 |
| About | Final | 100 | 100 | 100 | 100 | 1,207–1,209 | 0.0003 | 68–77 |
| Products | Existing export | 99–100 | 96 | 96 | 100 | 1,209–1,211 | 0.0006 | 68–70 |
| Products | Final | 97 | 100 | 100 | 100 | 2,409–2,412 | 0.0006 | 71–75 |
| Contact | Existing export | 100 | 96 | 96 | 100 | 1,058 | 0.0006 | 45–46 |
| Contact | Final | 100 | 100 | 100 | 100 | 1,057–1,058 | 0.0006 | 59 |

Home transfer fell from 4,807,221 to 1,125,164 bytes in the first samples, with images at 4,075,351 → 450,587 bytes and JavaScript at 502,913 → 479,639 bytes. The old homepage trace attributed LCP to the video poster while the large logo, office artwork, and product image competed for bandwidth. The final export prioritizes the poster and first product image, and avoids eager video playback. Home and Products still warrant real-device loading checks. The comparison does not establish production-network timings.

The interrupted source nested multiple animation approaches, hid key content before initialization, passed millisecond-scale values into GSAP delays, and animated sticky header dimensions. The final export uses native scrolling, CSS opacity/transform transitions, and a shared reveal observer. The header stayed 112 px before and after the scroll state changed. The headless scroll-reversal sample recorded p95 frame intervals of 7.0 ms for the existing export and 7.1 ms for the final export. This single scripted comparison measures frame delivery on one machine.

Chromium checked 198 page, width, and theme combinations across 11 public routes, including the five detail pages. It detected 0 horizontal-overflow cases, 0 unexpected page statuses, 0 primary-heading issues, and 0 browser or network errors. All 21 sampled internal links resolved. Missing, administrative, and inquiry API paths returned HTTP 404. Browser interactions recorded: skipLink, mobileMenu, themePersistence, reducedMotion, videoPlayback. Bulletin filter restored 3 entries. The homepage remained readable with JavaScript disabled.

axe reported 0 automated violations across 22 desktop route and theme scans. Manual video-caption review and contrast over imagery remain open. The promotional MP4 includes an audio track and needs company-approved captions where required. Screen-reader, physical mobile, and cross-engine browser testing remain outstanding.

Local release verification passed lint, TypeScript, eight automated tests, the production build, Git whitespace checks, and validation of 13 generated HTML indexes including error pages. Local evidence relative to the audit folder includes browser.json, Lighthouse JSON reports, two homepage traces, and desktop/mobile screenshots. The archived Sprint 3B measurements below describe the previous architecture and provide separate historical context.

---

# Sprint 3B Performance Audit

**Date:** 2026-12-06 (Asia/Manila)
**Status:** Local lab comparison completed; field performance and repeatability remain unverified.

## Method

The supplied baseline was measured on local routes before the targeted changes. The post-change runs used Lighthouse CLI 13.7.0, Chrome headless, the optimized Next.js production build, mobile form factor with simulated throttling, and the same localhost environment and Lighthouse categories for `/`, `/contact`, and `/admin/login`. Build validation used a process-only `NEXT_PUBLIC_SITE_URL=https://mln.example`; no environment file was changed. The local origin was loopback. These are single-run laboratory samples, not production or field data. Lighthouse results vary between runs and the baseline notes supplied for this comparison did not include category scores, so no baseline values are claimed for Accessibility, Best Practices, or SEO.

## Before and after

| Route | State | Performance | Accessibility | Best practices | SEO | LCP | CLS | TBT |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| Home | Before | 46 | Not recorded | Not recorded | Not recorded | 8,104 ms | Not recorded | 1,962 ms |
| Home | After | 73 | 100 | 96 | 100 | 924 ms | 0.031 | 1,688 ms |
| Contact | Before | 74 | Not recorded | Not recorded | Not recorded | 3,496 ms | Not recorded | 658 ms |
| Contact | After | 100 | 100 | 96 | 100 | 920 ms | 0 | 86 ms |
| Admin login | Before | 83 | Not recorded | Not recorded | Not recorded | 931 ms | Not recorded | 692 ms |
| Admin login | After | 100 | 100 | 96 | 66 | 933 ms | 0 | 82 ms |

The staff login route was not changed. Its score and TBT varied substantially between single runs, so the difference is treated as lab variance, not an improvement attributable to this work. The SEO score of 66 is expected for the private staff sign-in page and is not a public-page target.

## Trace findings and changes

- Before, the home LCP candidate was the hero heading inside an in-view Motion section. It began transparent and translated, delaying its visible paint. The contact LCP candidate was the contact information paragraph inside the same animated wrapper. The pre-change traces attributed about 1.9 seconds of home LCP render delay and 1.4 seconds on Contact to element rendering after the document response; these figures are specific to the observed trace.
- Home and Contact used a client Motion wrapper for simple entrance effects. Those sections are now semantic server-rendered sections, removing that animation and its route-level Motion client work while preserving content and spacing. The design tradeoff is that those two routes no longer fade/slide sections into view.
- The home hero video previously attempted unmuted autoplay with JavaScript and loaded metadata on initial view. Browsers blocked that autoplay, while the 5.08 MB video remained a costly resource. It now uses native controls without autoplay and `preload="none"`; playback remains available on user action. The existing 822×462 poster was converted to a visually checked WebP derivative at the same dimensions, reducing the poster from about 807 KB to about 89 KB. This keeps the image composition while reducing transfer size.
- After changes, traces showed less script evaluation and smaller unused-JavaScript opportunities on Home and Contact. The Home LCP candidate remains the hero heading. Contact’s initial script and blocking time fell substantially in the measured sample.
- Font review found `next/font` with `display: "swap"` and no font preload. The observed LCP delay was attributed to animated content visibility and client execution; the font trace was not identified as the main cause. The Home CLS sample has no confirmed element attribution.

## Interpretation and limits

Home’s LCP improved by 7,180 ms and Contact by 2,576 ms in these samples. Their TBT changed by −274 ms and −572 ms respectively. Home CLS measured 0.031 after the change; this is below the commonly used 0.1 “good” threshold, but no comparable baseline CLS was recorded and no repeat sample was available. Treat it as a follow-up signal, not a confirmed regression or a stable result. Contact and Admin login both measured CLS 0.

The Lighthouse CLI repeat attempt could not be started in the current execution context: Windows returned “The user name or password is incorrect” while launching the hidden local server, before Lighthouse ran. Therefore the post-change values above are the previously completed runs, not a fresh repeat. No field LCP, INP, or CLS data is available. Lighthouse scores are directional and must not be interpreted as real-user performance or a guarantee across devices, networks, or Vercel Preview.

No formal axe-core or WCAG audit is claimed here. Automated category scores do not establish WCAG conformance.

## Existing production-mode cache observation

The local optimized build had 60-second revalidation on public content routes. A read-only observation showed a stale-while-revalidate response after the freshness window and a later cache hit. No content mutation was performed during that observation, so cache invalidation and scheduled visibility remain covered only by the existing hosted acceptance plan, not by this performance audit.

## Follow-up

Repeat at least three Lighthouse runs per route using the same Chrome/Lighthouse versions and profile, and compare medians before treating score/TBT differences or the Home CLS sample as stable. Check the recorded Home layout-shift attribution with the generated Lighthouse report when available. Obtain protected Preview field or production real-user data only after deployment and database safety gates are separately cleared.

## December 6 repeat samples

Three runs per route on the existing optimized build at application commit `5e7bdd8`, using Lighthouse 13.7.0 with its default mobile simulation and installed headless Chrome on Windows loopback. CMS fetching was disabled for the local audit server. Other QA ran on the same workstation, so small timing differences are subject to host load. No performance code changed in this run.

| Route | Performance / Accessibility / Best practices / SEO (medians) | Median LCP | Median CLS | TBT samples and median |
|---|---|---:|---:|---|
| Home | 99 / 100 / 96 / 100 | 923 ms | 0.031 | 114, 96, 88 ms (96 ms) |
| Contact | 100 / 100 / 96 / 100 | 914 ms | 0 | 54, 121, 62 ms (62 ms) |
| Staff login | 100 / 100 / 96 / 66 | 918 ms | 0 | 66, 73, 60 ms (66 ms) |

The earlier 1,688 ms homepage TBT did not recur in these samples. These medians do not establish field performance.

In the third Home sample, Lighthouse attributed 819 ms of main-thread work to style/layout and 449 ms to script evaluation. The longest observed task was 254 ms. These raw trace totals measure different intervals from simulated TBT.
