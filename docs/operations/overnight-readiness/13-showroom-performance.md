# 13 — Showroom performance

Measured locally on 2026-12-20 UTC. Baseline was commit 6d66484. The final export
uses the same synthetic release origin and static server. No hosted systems,
owner artwork or approved records were changed.

## Changes

- Shared navigation no longer automatically downloads route data for links
  before a click. Navigation still works on desktop, mobile and without
  JavaScript. The first click may wait for its route data.
- Desktop audience cards at 1x use existing 800px AVIF artwork. Higher
  resolution displays and browsers without AVIF retain the original images.
- The browser audit found insufficient contrast on the variant prices added in
  the previous checkpoint. Their text now inherits the surrounding panel color.

## Matched measurements

Each value is the median of three cold Chrome 159.0.8154.108 runs at 1440×900.
The local static server was unthrottled. The browser waited for load plus
1.5 seconds without interaction. External requests were blocked. Transfer
figures sum the medians of the individual categories, including response
headers where reported by Chrome.

| Route | Requests before / after | Transfer bytes before / after | LCP ms before / after |
| --- | ---: | ---: | ---: |
| Home | 45 / 27 | 898240 / 690889 | 1088 / 1084 |
| Products | 40 / 23 | 570816 / 534062 | 1136 / 1136 |
| VoltShield | 40 / 22 | 455174 / 415348 | 916 / 908 |
| CardioVolt | 40 / 22 | 446216 / 406406 | 1012 / 872 |
| Services | 38 / 20 | 319886 / 280023 | 892 / 892 |
| Bulletin | 38 / 21 | 318564 / 284010 | 792 / 756 |

Home image transfer fell from 585813 to 418256 bytes. Home script transfer
fell from 149628 to 137238 bytes. Fonts transferred 74240 bytes and CSS
34703 bytes in both runs. Initial video transfer was zero. The three exported
MP4 files are 5201738, 12375086 and 9362041 bytes and load on interaction.

CLS was zero on five routes and 0.0029 on CardioVolt in both runs. The local
timing samples are small and variable. They do not establish a real-user LCP
improvement or hosted performance. No mobile-network throttling, physical
device, sustained traffic or hosted caching was measured. Unfinished requests
are reported using the bytes received by the observation cutoff.

The audience screenshots were inspected at the same desktop size with reduced
motion. The full-grid mean absolute RGB difference was 1.24 on a 0–255 scale.
No artwork was replaced. The original higher-resolution files remain available.

## Budgets and checks

- Release build, static export and existing budgets passed. Final JS gzip was
  228159/250000 bytes and CSS gzip was 39573/45000 bytes. Exported images were
  1731489/4194304 bytes and videos 26938865/30000000 bytes.
- Lint, typecheck and release search checks passed. Unit tests passed 33 site and 111 Studio cases. One optional FFmpeg case was skipped in the suite and passed separately with the installed binary.
- Browser checks passed 252 layouts and 58 accessibility scans with zero
  violations or browser errors. Video feed, hero geometry, keyboard and mobile
  navigation, customer journeys and reduced-motion checks passed.
- The first browser run found two contrast scan failures on variant prices.
  The styling was corrected and the full browser suite passed on the final export.

## Reproduce

Build with npm run build:release using NEXT_PUBLIC_SITE_URL set to
https://www.mln-evidence.com and MLN_REVIEW_SAMPLES and MLN_ATLAS_PREVIEW set to
0. This origin is a local test value only. Run
node scripts/measure-showroom-performance.mjs followed by an output JSON path.
Set MLN_PERFORMANCE_EXPORT_DIR to an absolute export directory to measure a
separately built baseline with the same script. Use commit 6d66484 for the
before build. Chrome is the default browser.

Raw samples are in [baseline](13-performance-baseline.json) and
[after](13-performance-after.json). For hosted or mobile performance decisions,
collect representative measurements on the authorized environment before making
further changes.