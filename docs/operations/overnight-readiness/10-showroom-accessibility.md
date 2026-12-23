# 10 — Public showroom accessibility and customer journeys

Next checkpoint: [11 — Studio marketing exports](11-marketing-verification.md).

Verified locally on 2026-12-20 UTC in the isolated operations worktree, branch `codex/overnight-operational-readiness`. No push, merge, deployment or hosted changes were made. Mission 030 and PR #53 remain untouched.

## Findings and changes

- The mobile menu depended on JavaScript. A visitor without it could not reach the primary navigation. The menu now uses the browser's native disclosure, with Escape and focus restoration when JavaScript is available. The accessible name and expanded state are exposed to Chrome's accessibility tree.
- Enlarged text at a narrow viewport pushed header controls and a page action outside the screen. The header now wraps and the action can wrap its text. The menu remains scrollable when space is limited.
- The existing product, comparison, search, finder, service and contact interfaces were retained.

## Verification

- `npm run build:preview` passed using the reserved local review origin.
- `npm run lint` and `npm run typecheck` passed.
- `npm test` passed 33 site tests and 106 Studio tests, with 0 failures or skips.
- `npm run verify:http` passed 17 direct pages, four indexes, 14 absent paths, 16 router segments, headers, media ranges and redirects.
- The browser suite passed 306 layouts and 70 automated accessibility scans, with 0 violations or browser errors. Chrome 159.0.8154.108 was used.
- `node scripts/verify-customer-journeys.mjs` passed keyboard and no-JavaScript navigation, mobile touch discovery, comparison, finder, search and resource navigation, eight accessibility scans, and 320px reflow at 200% root text size across eight routes. No browser errors were reported. The new check also runs with `npm run verify:browser`.

## Evidence and limits

- [Mobile menu with JavaScript disabled and keyboard focus](images/showroom-mobile-menu-no-js.png)
- [Mobile menu with enlarged text](images/showroom-mobile-enlarged-menu.png)
- The resource center has no approved downloadable files in this checkout. Its pending state and contact link were checked. A real download still needs an approved file.
- Accessibility-tree inspection and automated scans were used. A physical screen reader, real touch hardware and browser-level zoom were not tested. The text enlargement check used a 200% root font setting.
- The native menu works without JavaScript. Interactive search, filtering and comparison still rely on JavaScript.
