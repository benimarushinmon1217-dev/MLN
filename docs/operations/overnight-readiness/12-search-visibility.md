# 12 — Search visibility and content consistency

Verified locally on 2026-12-20 UTC in the isolated operations worktree on
codex/overnight-operational-readiness. The starting checkpoint was 0039f8f.
Mission 030 and PR #53 remain untouched. No search submission, DNS change,
deployment or hosted configuration change was made.

Next checkpoint: [13 — Showroom performance](13-showroom-performance.md).

## Findings

The product detail page omitted the approved per-variant prices shown on the
products page. Each variant now displays its supplied price when present.
No approved records or claims were changed.

The export check compares product headings, supplied prices and specifications,
product structured data, search entries, link destinations and fragments,
and sitemap URLs with the approved records and indexing policy. It also checks
that preview pages have no canonical or structured data and carry noindex.
The browser is limited to the local static server.

A disposable policy fixture covers archived and private products, unlisted
products, noindex records, future and expired bulletins, and demo bulletins.
Unlisted published products can retain a direct page while staying out of
customer discovery. Withdrawn records must be removed from public routes and
indexes on the next build.

## Verification

- Release build and static export validation passed using the local test origin
  https://www.mln-evidence.com as a string only. It is not an approved launch
  domain. The export had 14 pages, 12 sitemap URLs and 170 files.
- Release browser verification passed across 14 pages, 14 search entries and
  three listed variants. Three published product pages were checked, including
  the unlisted direct page. Product, WebSite, Organization and breadcrumb
  structured data were generated as expected.
- Preview build and static validation passed across 17 pages and 193 files.
  Browser verification passed with 16 search entries, no sitemap URLs, no
  canonical links and no structured data. Preview samples remain excluded from
  public search.
- npm run lint and npm run typecheck passed. npm test passed 33 site tests and
  111 Studio tests with one FFmpeg test skipped because its path was unset.
  The skipped test passed separately using the installed FFmpeg.
- The new focused visibility fixture passed. Run npm run verify:search with
  --preview or --release after building the matching export. Release checks
  require the same NEXT_PUBLIC_SITE_URL used for the build.

## Decisions and next action

MLN must confirm the actual HTTPS release origin and approve any bulletin
content before launch. Prices and specifications were checked for consistency
with the local approved records only. MLN should confirm their current
commercial and technical accuracy before publication. No search engine was
contacted, so external indexing and ranking remain unverified.

Continue with owner review of the release origin and current product records.
Keep preview indexing disabled and obtain separate authorization for any
publication or search-engine submission.