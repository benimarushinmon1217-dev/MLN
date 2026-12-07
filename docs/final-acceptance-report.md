# MLN Sprint 2 — Final Acceptance Report

> **Sprint 3 update (2026-12-06):** PR #2 has since been merged into `main` at `abc9e23d488dc6ae8cda6ed0349157e3f2834b58`; its Sprint 2 evidence below is a dated historical acceptance snapshot. Sprint 3 added the inactive-inquiry-form safety fix and regression test. Fresh lint, TypeScript, 20/20 tests, production build, high-severity audit (0 vulnerabilities), and local production route/cache checks passed. Main Preview auth and runtime database association, hosted lower-role/cache tests, and formal axe/Lighthouse audits remain incomplete. See [Sprint 3 handoff](./sprint-3-final-handoff.md) and [execution ledger](./sprint-3-execution-ledger.md) for current results.

**Date:** 2026-12-05 (Asia/Manila)
**Branch:** `codex/sprint-2-readiness`
**Baseline head before this report:** `9e94461e0123a6e2ba5df17c0314cfb02d115c60`
**PR:** [#2 — Sprint 2: CMS readiness and release validation](https://github.com/benimarushinmon1217-dev/MLN/pull/2), open and draft
**Preview:** [Protected branch Preview](https://mln-public-website-review-git-codex-sprint-2-beadf9-helios-1217.vercel.app)

This report is the current acceptance snapshot. Older QA entries below it are chronological records and may describe earlier deployment states; use this report for the final acceptance state.

## Executive result

Sprint 2 is suitable for a **restricted management demonstration in the protected Preview**, with the limits below. It is **not ready for production launch**. Current read-only Preview checks confirmed staff sign-in, the Super Administrator CMS, all representative public routes, theme switching, and responsive widths from 320px to 1920px. Fresh local lint, TypeScript, tests, production build, dependency audit, and whitespace checks passed.

The effective Preview database association could not be independently verified from the running application. The project owner’s prior manual confirmation identifies development project `gmyjoupodijucedxhfgs` and excludes production project `kzeihwfkefdsalimbrkq`; this is configuration evidence, not runtime proof. Lower-role live access and mutation-based Preview/production ISR checks were not run. Lighthouse and formal WCAG audits were unavailable, so no scores or conformance claim are made.

## Acceptance matrix

| Area | Result | Evidence and limits |
|---|---|---|
| Branch, PR, deployment | **PASS** | PR #2 is open and draft against `main`; current baseline head `9e94461…` has a successful Vercel status. The stable protected Preview is reachable in the authorized browser. |
| Development/production isolation | **PARTIAL** | Owner-confirmed Preview configuration points at development and excludes production. The Preview’s effective server-side project reference was not independently observable. No production access/write was performed. |
| Staff authentication and Super Admin | **PASS** | User completed a fresh sign-in and confirmed CMS opened. Current Preview shows the authenticated Super Administrator workspace and session-gated Admin Controls. No additional email was sent. |
| Lower-role permissions | **PARTIAL** | Complete 4-role × 13-action permission matrix is now regression-tested; route handlers enforce server-side roles. Only one hosted Super Administrator exists, and hosted staff/role changes are prohibited. |
| Public page rendering | **PASS** | Home, About, Products, current product detail, Services, Bulletin, Contact, and Staff sign-in rendered in Preview with the expected title/H1 and main landmark. No sampled route showed missing `alt` attributes, loaded-image failures, unlabeled fields/buttons, or captured console errors/warnings. |
| Responsive layout | **PASS (sampled)** | On the homepage at 320, 390, 768, and 1920 CSS px, document/body width stayed within the viewport. Earlier branch checks also sampled 1024 and 1440px. This is a bounded route sample, not every route at every width. |
| Light/dark themes | **PASS (visual spot check)** | Both palettes rendered; toggling back restored the original dark palette. Contrast ratios were not formally measured. |
| CMS content/media lifecycle | **PASS historically in development; PARTIAL for current Preview** | Earlier authorized synthetic development workflow passed create/edit/review/publish/update/archive and media replacement checks; cleanup of the specifically authorized test records/files was verified. Current Preview CMS was inspected read-only and existing records were preserved. No current Preview writes were run. |
| Scheduling and ISR | **PARTIAL** | Earlier development scheduled visibility checks passed. Source routes use a 60-second revalidation interval and mutation handlers invalidate relevant listing/detail/home routes; local production build reports `1m`. Production-mode HTTP freshness/invalidation could not be observed: the server started, but loopback HTTP timed out. No hosted write was authorized. |
| Authentication/session/origin security | **PASS for tested source and observed Super Admin flow** | Preview sign-in completed with stable branch-origin fix. Tests cover preview/local redirects, callback exchange, closed failures, and unsafe redirect rejection. No deployment environment values were exposed. |
| Inquiry notification | **PARTIAL** | Retry attempt fencing, duplicate-risk messaging, origin checks, and Super Admin-only retry are covered by tests and source review. No real inquiry, SMTP delivery, or retry email was sent. Business configuration/approval remains outstanding. |
| Accessibility | **PARTIAL** | Sampled pages expose main landmarks, one H1 each, image `alt` attributes, and named visible controls. No automated axe/Lighthouse audit, screen-reader review, full keyboard audit, or formal WCAG conformance test was available. |
| Performance / SEO | **PARTIAL** | Static build completed and representative pages rendered with titles. Lighthouse scores, LCP, CLS, TBT, FCP, Speed Index, bundle-size profile, and field metrics were not available. No performance score is claimed. |
| Security / dependency review | **PASS for bounded source review and audit** | Server-only wrapper uses `SUPABASE_SECRET_KEY`; CMS APIs enforce session/role checks, and mutations enforce same-origin checks. Upload MIME/size/signature rules and retry fencing were reviewed. `npm audit --audit-level=high` found 0 vulnerabilities. This is not a penetration test or independent runtime secret scan. |
| Production readiness | **FAIL / NOT READY** | Approved content, policy and contact decisions, dependable transactional email, company domain/hosting ownership, deployment/runtime isolation proof, lower-role QA, ISR/runtime verification, and release approval remain outstanding. |

## Fresh verification for this acceptance update

- `npm run lint` — **passed**
- `npx tsc --noEmit` — **passed**
- `npm test` — **19/19 passed** (includes exhaustive role/action matrix, auth redirect/callback, retry concurrency/fencing/uncertain SMTP, origin/IP abuse, workflow, cache path, validation)
- `NEXT_PUBLIC_SITE_URL=https://www.mln.example.test npm run build` — **passed**; public home/products/bulletin routes reported `Revalidate 1m`
- `npm audit --audit-level=high` — **passed; 0 vulnerabilities**
- `git diff --check` — run after staging the complete acceptance changes; result recorded at commit.

The production server reported Ready on `127.0.0.1:3102`; a read-only PowerShell GET timed out after 15 seconds. Only the server started for this check was stopped. This execution-environment boundary means production-mode HTTP/ISR behavior is not verified.

## Security and hosting evidence

- Source separates publishable Supabase access from the `server-only` admin client. The privileged credential is named `SUPABASE_SECRET_KEY` and is not exposed through a `NEXT_PUBLIC_` variable. A text scan of built `.next/static` JS/CSS found no `SUPABASE_SECRET_KEY`, `service_role`, or common `sb_secret_` markers. This is not a runtime inspection of every response or an external penetration test.
- Development project: `gmyjoupodijucedxhfgs`. Restricted production project: `kzeihwfkefdsalimbrkq`.
- The Preview configuration was previously manually reconfirmed by MLN as development-only with no production database override. Current browser content/authentication is consistent with a working CMS but does not itself prove the Supabase host. Direct runtime association remains **PARTIAL**.
- PR head status is Vercel **success** for `9e94461e0123a6e2ba5df17c0314cfb02d115c60`. This confirms deployment status, not the runtime database association.
- No hosted content, staff, role, Auth setting, environment variable, schema, production, DNS, or MLN IT member-system change was made during this acceptance pass.

## Controlled hosted ISR follow-up plan (approval required)

If management wants deployed lifecycle/cache validation, separately authorize one bounded synthetic test in development project `gmyjoupodijucedxhfgs`:

1. Create one bulletin with a unique `MLN ACCEPTANCE TEST` title and slug, clearly synthetic copy, no customer information, and no media.
2. Read the public listing/detail before and after publish; update its summary and body and verify the live detail changes after explicit invalidation.
3. Schedule a future publication/unpublication boundary and observe fresh public requests and cache headers through at least one 60-second ISR window.
4. Archive the synthetic item; confirm it disappears from public listing/detail, then permanently delete only that exact synthetic record if approved at action time.
5. Confirm the synthetic record is absent. Preserve its required audit history and all pre-existing records. Do not send email or add staff.

This plan is not authorization to run the test. Scheduled RLS visibility and production ISR are distinct: the former was previously exercised in development; the latter remains unverified.

## Remaining requirements and next action

Management should use [the approval checklist](./management-approval-checklist.md) to name content/legal/contact/privacy owners and approve source copy, public inquiry handling, retention, transactional mail, domain/hosting ownership, member-system boundaries, and the production release gate. Use [the CEO demo guide](./ceo-demo-guide.md) for a read-only Preview walkthrough. Keep PR #2 in draft until the runtime database association and the remaining acceptance items are resolved.

## Sprint 3 checkpoint on December 6

**PARTIAL.** Editor-owned editing and review passed. Moderator and Administrator publication and removal passed previously. Super Administrator workspace access was verified. Fresh local accessibility and performance results are in the linked Sprint 3 audits. Remaining gaps include the full hosted denial matrix, request-level cache timing, cleanup, management guest access and approval. See [current handoff](./sprint-3-final-handoff.md).
