# SILVA discovery and comparison

## Changes

- Search variant titles include their parent product name. Queries such as VoltShield 60 µF now find the matching variant and show its context.
- An empty search can offer a single, one-edit spelling suggestion derived from indexed public content. Ambiguous corrections are left unsuggested.
- An explicit comparison link with unavailable items now opens an empty comparison instead of selecting unrelated defaults. Valid selections remain available.
- Search suggestions use published products and services. No approved content or product claims were changed.

## Verification

- Lint and typecheck passed. All 15 SILVA unit tests passed.
- Preview build and search consistency passed for 17 pages, 16 search entries, 2 listed products and 3 variants. The consistency check verified exported links and anchors.
- Existing performance budgets passed. JavaScript 229,008 of 250,000 bytes, CSS 39,573 of 45,000 bytes, images 2,248,517 of 4,194,304 bytes, video 26,938,865 of 30,000 bytes.
- Browser verification passed 306 layouts and 70 accessibility scans with zero violations or browser errors. Mobile journeys also passed, including variant search, CardioVolt, spelling guidance, empty comparison and shortlist navigation.
- A disposable synthetic resource build passed browser checks for search, actual PDF download, printable content, bulletin references and private-path exclusion. The fixture required `MLN_REVIEW_SAMPLES=0` and `MLN_ATLAS_PREVIEW=0` to model publication. The current approved source contains no downloadable resources.

## Limits and next action

The spelling suggestion handles one unambiguous edit or adjacent transposition and requires a matching indexed result. Complex misspellings retain the existing no-results guidance. The synthetic PDF does not establish approval of any real download.

Review the local commit before any separate publication decision. No push, merge, deployment or Cloudflare change was made. PR #53 and Mission 030 remain untouched.
