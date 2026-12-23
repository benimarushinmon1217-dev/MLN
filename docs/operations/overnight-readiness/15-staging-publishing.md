# Studio staging publication rehearsal

## Outcome

Prepared a local, signed staging candidate and a separate Studio rehearsal for `mln-staging`. The existing production and Git publication paths remain separate. No upload, push, merge, Cloudflare change or Mission 030 change occurred.

The last owner dashboard evidence showed an ad hoc deployment and a Git Connect control. Direct Upload accepts a built folder through Wrangler or the dashboard. A Git push alone will not publish that project. The current account configuration and branch were not checked live. The proposed branch is `main`, which would update the staging project's primary alias if configured as its production branch. See [staging publication instructions](../../atlas/STAGING_PUBLISHING.md) for the required owner checks and authorized procedure.

## Local verification

- Signed candidates bind the staging destination and source commit. Preparation requires a clean committed checkout, checks tracked public inputs and rebuilds from approved content. Export validation checks private paths, review-sample exclusion and indexing restrictions.
- Mock scenarios cover successful publication, rejection, failed verification, interruption and reconciliation, retained rollback, wrong destinations, changed source and altered attestations. The staging ledger is separate from production.
- An offline build in a disposable checkout produced 170 files, 14 public pages and zero sitemap URLs. Artifact SHA-256 was `1d4ef9b63fef57740a54eecc20d9ca95390d6da7b433f3bd7d18f6c3d82a16e1`. Simulated deployment and rollback succeeded with zero external calls. The temporary candidate was removed.
- Lint and typecheck passed. npm test passed 33 site tests and 120 Studio tests. One optional FFmpeg test was skipped.
- Studio browser verification passed 22 scenarios and 11 accessibility scans with zero violations, overflow or console errors. A copied-workstation fixture initially missed two imported scripts. The fixture was corrected and the full suite rerun.

## Remaining gates

No hosted deployment or status was tested. An owner must confirm the account, staging-only domains, actual production branch, current rollback deployment and Free plan before authorizing any upload. The candidate is static-only. If the project requires Pages Functions, bindings or the video Range handler, stop and review a compatible package before changing the staging alias. Hosted Range, playback, security and access acceptance remain unverified.

The next action is to prepare a fresh candidate from the reviewed committed source and follow the staging guide after separate authorization. PR #53 and Mission 030 remain untouched.
