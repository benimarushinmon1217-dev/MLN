# Project Atlas implementation report

## Executive summary

Atlas adds a separately launched Content Studio to the Modern Life Network repository. Nyl can manage structured showroom copy and media, save and synchronize private drafts, preview with the public templates, prepare an audited release, create and verify backups, and generate reports and marketing assets. The showroom continues to produce independent static files for Cloudflare Pages. Owner approval gates apply to live deployment, company claims and launch.

See the [operator guide](README.md), [architecture decisions](ARCHITECTURE.md), [recovery guide](RECOVERY.md), [media guide](MEDIA.md), and [acceptance matrix](ACCEPTANCE_MATRIX.md).

## Repository baseline and recovery checkpoint

The starting checkout was `D:\Ramoel\PORTFOLIO\MLN` on `codex/mln-premium-cinematic`, HEAD `08180a66354b2296a1c86211958e14c974173900`. Its configured remote points to `benimarushinmon1217-dev/MLN`. The first status showed 29 modified files, ten untracked files and no staged changes. Concurrent Foundation and Silva work also changed this checkout during the task. The baseline snapshot in this task’s `atlas-baseline` evidence folder records the initial Git status, revision and SHA-256 values for 150 verified copies.

The baseline ran on Node 24.15.0, npm 11.12.1 and Next.js 16.4.6. ESLint, eight automated tests, TypeScript, the Next static build and 14 baseline HTML export checks passed. Chromium captured 36 desktop and mobile views across both themes. It recorded zero uncaught JavaScript errors and six views with automated contrast findings.

## Architecture and implementation decisions

Atlas uses a local HTTP application with its own port, state directory, shell-free command dispatch and one-use launch grant. The Next.js showroom remains an App Router directory export. The public build uses the approved JSON, public content adapter and existing templates. Studio has its own runtime and a separate authenticated origin for preview. Draft repositories, bundles, archive passwords and diagnostics stay within the operator’s private environment.

Keystatic was evaluated against the existing typed content adapter and the requirement for one private preview, upload, revision, publishing and recovery workflow. Atlas extends the existing adapter with a single schema-versioned JSON document and uses a small standalone Studio for the additional operations. The older CMS and Supabase files remain historical. [Keystatic local and GitHub modes](https://keystatic.com/docs/local-mode)

## Content and public generation

- Migrated homepage and company copy, navigation, contact, product and service listings, bulletins and SEO settings to the validated contract. It retains three documented VoltShield variants at 30 µF, 60 µF and 120 µF. Additional specifications require verified MLN source material.
- Retained stable detail routes and connected stable IDs, relations, display ordering, approved media, resources and safe Markdown. Samples stay available for local review and are excluded from indexable release content. The baseline contained three demo bulletins and no approved resource downloads.
- Preserved APEX templates, native navigation, motion and color themes. Reused SILVA search, product discovery and resource interfaces. Export builds verify canonical routes, sitemap, text-only content links, social sharing images and markup, and provider file limits.
- Added optional field editing, duplicating, drafts, ready selection, a recoverable archival trail, slug confirmation, configurable review dates and audit history. Search and shortlist have canonical share metadata and remain excluded from search indexing.

## Studio operations

- The Workspace includes Products, Services, Bulletin, Company, Homepage, Resources, SEO and Navigation. Media lists originals, sizes, references and generated derivatives. Operators upload, replace, categorize, recover and inspect assets. A release only promotes approved references.
- The Publishing Center records exact changes and export checks against an isolated Git tree. Local approval, remote Git acceptance, remote build status and live route verification are distinct results. Studio uses a pending approval journal, deterministic export hashes and a parented commit to recover an interrupted approval. Previous content can be prepared as a new revision.
- The Command Center includes Git diagnostics, lint, types, tests, approved builds, export checks, content and media validation, dependency checks and Chromium audit. Jobs record timing, errors and progress. Selected-site diagnostics use bounded DNS, TLS, HTTPS and RDAP lookups and report unavailable evidence explicitly.
- The Scheduling runner pins the exact approved Git revision, target branch, origin and mode. It validates the time-zone offset, persists cancellation, and prevents duplicate authorized operations. The Windows workstation can run the optional scheduler command while powered on.
- Marketing produces print-ready HTML and PDF, QR and social PNGs, and campaign URLs from the approved content. Separate maintenance, management and coding-agent reports use actual outcomes. Dashboard links are configurable and await owner-supplied URLs.

## Verification evidence

| Check | Command and evidence |
| --- | --- |
| Full public verification | `npm run verify:release` with a disposable HTTPS `.com` fixture origin. Passed ESLint, 21 showroom/Foundation tests, 27 Atlas tests, TypeScript, production export and direct static HTTP checks. The base Atlas run skipped the optional FFmpeg and Windows directory-link cases. |
| Static export | `npm run build:release` and `npm run verify:http`. The verified release contained 155 files, 14 public HTML indexes and 12 sitemap URLs. It used 31,917,727 bytes. The largest file was the 12,375,086-byte web video. Separately gzipped chunks measured 213,791 bytes of JavaScript and 30,683 bytes of CSS. The HTTP harness checked 14 direct pages, four indexes, 14 absent paths, headers, ranges and redirects. |
| Advisory and Git checks | `npm audit --audit-level=high` reported zero vulnerabilities. `git diff --check` completed successfully. ESLint and Next are the existing project dependencies. npm warned that this ESLint 9 release has left support. |
| Studio desktop/mobile | `node scripts/atlas-studio-browser.mjs <evidence-directory>` verified the one-use grant, product duplicate, save and reload, private image preview, generated campaign link, QR download, and mobile keyboard/overflow. There were zero uncaught JavaScript errors and zero axe findings in the four scanned views. |
| Git drafts | `node --test tests/atlas-studio.test.mjs` verified encrypted transfer to a local bare repository, download to a second workstation, ciphertext without the fixture text, and preservation of conflicting local edits. |
| Publication | `node tests/atlas-publication.drill.mjs <scratch-directory> <evidence-file>` exercises the actual static build, approved review, checksum, promotion, simulated remote, mocked provider statuses, and rollback. Completion evidence is recorded separately from the unit tests. |
| Recovery | `node studio/recovery-drill.mjs <scratch-directory> <evidence-file>` verifies portable handover and encrypted backup, reconstructs a fresh Git workspace, runs `npm ci --offline`, launches Studio, checks draft and media recovery, and generates a credential-free public export. Completion evidence is recorded separately from archive unit tests. |

## Accessibility and performance

Chromium ran the public pages on 1440×900 and 390×844, light and dark, with reduced motion. Public routes rendered without JavaScript. Native mobile navigation was exercised by keyboard, the selected color theme persisted on reload, and searching for 60 µF found the documented product variant. Public page scans isolated remaining contrast in the light pricing table. A focused correction increased foreground contrast without changing layout or the approved artwork.

Lighthouse 13.8.0 runs against loopback with simulated mobile throttling and three trials per route. Earlier baseline medians were 47 performance, 21.28 s LCP, 0.0002 CLS and 1,460 ms TBT for Home, and 56 performance, 15.86 s LCP, 0 CLS and 756 ms TBT for Products. The first Atlas release measurement improved those to 72, 6.85 s, 0.002 and 169 ms on Home, and 84, 3.45 s, 0.025 and 179 ms on Products. The initial measurement predates the final responsive hero assets. Lab results do not measure live visitor performance.

## Backup, handover and costs

The encrypted backup includes current source, private state, approved and draft media, and Git history. It uses an authenticated archive with a checked manifest. Store the passphrase separately. A handover package contains source, lockfiles and approved materials. The operator can retain multiple local copies and verify a second copy in an owner-approved independent directory. Restore into a new workspace, then reconnect authorized services and schedule permissions. [Recovery procedures](RECOVERY.md)

Additional recurring infrastructure targets PHP 0 with the existing Git provider and Cloudflare Pages free-tier allowances. This excludes domain registration and renewal, staff or contractor labor, and any separately approved backup device or storage service. Free Pages allowance currently lists 500 monthly builds, 20,000 files and 25 MiB per file. [Cloudflare Pages limits](https://developers.cloudflare.com/pages/platform/limits/)

## Git state and approvals

The primary checkout remains on `codex/mln-premium-cinematic` at `08180a66354b2296a1c86211958e14c974173900`. Atlas and other working-tree edits are uncommitted. Local publishing tests use independent temporary repositories and fixture refs. The approved publishing base on an operator workstation must contain a reviewed committed Atlas and showroom tree. For initial setup, run `npm ci`, `npm run studio:setup` and `npm run studio`, or use the Windows launcher after setup.

Owner decisions for activation cover the actual production branch and Git credentials, authorized Cloudflare Pages project and domain, verified company claims and contacts, off-site backup location and passphrase custody, the dashboard or Search Console links, and any hosted automation. Technical readiness, content approval and public launch are separate decisions.
