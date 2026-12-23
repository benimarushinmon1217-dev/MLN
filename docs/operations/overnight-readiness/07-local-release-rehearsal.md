# 07 — Local production-mode release rehearsal

Status — Passed locally. The candidate remains local and uses a test origin. No publication is authorized.

## Candidate

- Source revision `99a4fcdbee6f67266ea514d54e6be5180c47f212`, clean detached checkout with its remote removed.
- Candidate `rc-20261220t194533-020a3ebb` contains 170 files and 32,150,799 bytes.
- Artifact digest `72c4f899f379cf6fb4b8774e977c590b8c50d0a0ccd046b16d7081d9efb4be85`.
- Approved-content digest `257cabe8b2cbfe54afd206e6a5ec647e4a095807572e1e5b940584d18d584cf1`.
- Manifest file SHA-256 `f389f8ae542d09899b488efa76885ceb462a097a5b17ad60ccdc4f9e25ae7873`.
- Retained in the local sibling folder `MLN-release-rehearsal-2252c2c` under `candidate-state-final/production/candidates/rc-20261220t194533-020a3ebb/`. The `artifact` directory holds the export and `manifest.json` lists each file, size and SHA-256. The signing key stays in the separate private state directory.
- The release build used `https://mln-evidence.com`, an existing test fixture in the repository. It was not contacted and is not an approved public origin.

## Verification

- Offline `npm ci --ignore-scripts` installed 462 packages. Node 24.15.0, npm 11.12.1, Git 2.54.0 and FFmpeg 9.1 were used on Windows.
- Content validation, lint, typecheck and `build:release` passed. Tests passed 33 site checks and 95 Atlas checks with zero skips. The optional FFmpeg test was enabled. npm reported an ESLint deprecation warning.
- Export checks passed 14 public pages, 12 sitemap URLs, 170 files and hosting limits. Local HTTP checks passed four indexes, 14 absent paths, 13 router segments, security headers, media ranges and redirects. Performance budgets passed.
- A synthetic private draft and an unapproved public-file canary were present during the first build and excluded. The final build ran after removing the fixtures. Export checks also scan for restricted paths and credential patterns. This is a bounded pattern scan.
- All 33 published asset files matched their source or the deterministic image optimization output. Seventeen images were optimized. The signed manifest was verified twice against the retained files.
- Browser comparison checked homepage, About, Products, Services and all three product detail pages against selected approved text. All four service summaries matched. Three excluded sample bulletin URLs returned 404 and were absent from search. The search product descriptions matched source. No external browser requests occurred.
- Chromium 159.0.8154.108 passed 252 layouts and 58 accessibility scans with zero violations or browser errors. The local browser inspection also opened Home and Products.
- The bridge simulated two publications and rollback to the first simulated deployment, with zero external calls. Both simulations used the same candidate. The separate staging Git regression test restored distinct fixture content through a local fast-forward.

## Recheck

From the retained `source` checkout, run the following with the local Node dependencies installed. Supply the absolute path of the sibling state directory.

```powershell
node scripts/rehearse-local-release.mjs "<absolute candidate-state-final path>" rc-20261220t194533-020a3ebb
```

To create a fresh local candidate from a release export, set `NEXT_PUBLIC_SITE_URL` to the test origin, run `npm run build:release`, then run the script with a new absolute state directory outside the checkout and no candidate ID. The script refuses to overwrite existing state. The retained `content-compare.mjs` and `content-comparison.json` provide the additional browser comparison evidence.

The manifest reproduces verification of this exact artifact. A new Next.js build may have different generated filenames or bytes. Local signatures establish integrity with the local key only. No hosted acceptance, production origin approval or deployment was performed.
