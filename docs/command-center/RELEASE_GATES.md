# MLN RELEASE GATES

## Gate 1 — Local Engineering Consolidation Gate (Mandatory for Review Branches)
- `npm run lint` (`0` errors)
- `npm run typecheck` (`0` errors)
- `npm test` with `ATLAS_TEST_FFMPEG` set (`0` failures, `0` skips)
- `npm run build:preview` + `npm run inspect:export -- --preview` (`0` private leaks, within `20,000` files & `25 MiB` asset cap)
- `npm run verify:budgets` (gzipped JS `<= 250 KB`, CSS `<= 45 KB`, images `<= 4 MiB`, videos `<= 30 MB`, runtime deps strictly allowlisted)
- `npm run verify:http` (`_headers`, `robots.txt`, `404.html`, directory compression, MP4 `206`/`416` Range, no `/studio` or `/.atlas` exposure)
- `npm run verify:hero-video`, `npm run verify:browser`, `npm run verify:studio-browser`
- `npm run studio:media-audit` + `node studio/workstation.mjs doctor`
- `npm run verify:release -- --preview`
- Clean-checkout build & test verification in an isolated Git worktree

## Gate 2 — Assurance Command Gates (Pre-Launch Prerequisites)
- **AEGIS (`015–017`):** Threat model sign-off, path/symlink/CSRF/XSS/SSRF verification, integrity attestation decision, `npm audit` clean.
- **SENTINEL (`018–020`):** Crash/lock recovery verification, backup restore drill, corrupted-state fail-closed checks.
- **POLARIS (`021–023`):** Accessibility, responsive geometry, and operator/customer clarity sign-off.
- **VELOCITY (`024–025`):** Reproducible performance baseline/final trace verification, cross-browser/degraded/Range matrix, and deterministic performance budgets.
- **Independent Audit (`028–029`) & RC (`030`):** Cross-domain verification report.

## Gate 3 — Official Production Activation Gate (Owner-Only)
- Explicit written owner authorization for domain registration, Cloudflare account/API token, and public launch.
- Company sign-off on `src/content/approved.json` and `public/images/*`.
- `NEXT_PUBLIC_SITE_URL` set to approved HTTPS `.com` origin (`npm run build:release`).
- External staging Edge/Range/rollback drill passed before production DNS cutover.
