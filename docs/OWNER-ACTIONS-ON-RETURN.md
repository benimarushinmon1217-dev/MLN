# MLN Owner Actions on Return

Use this as the single return checklist. No secrets, passwords, authentication codes, or magic links should be sent to Codex. Priorities: P0 blocks safe technical validation; P1 blocks broader acceptance; P2 blocks management/production decisions.

## A. Immediate technical actions

- [ ] **OA-01 · P0 · Check Preview deployment environment association.** In Vercel open the `mln-public-website-review` project → Deployments → select the current `main` Preview, then Settings → Environment Variables. Confirm Preview variables only reference development Supabase `gmyjoupodijucedxhfgs`; confirm no production project URL/key override exists. Do not copy values into chat. Expected: secure dashboard confirms development only. If this is not true, stop using the Preview for authenticated CMS. Blocks main Preview CMS validation and production launch; not the protected Sprint 2 read-only demo. Estimated 5–10 minutes. Rollback: restore prior Preview variable values in Vercel and redeploy Preview; do not touch Production.
- [ ] **OA-02 · P0 · Check main Preview auth redirect allowlist.** In the development Supabase project `gmyjoupodijucedxhfgs` → Authentication → URL Configuration, inspect Site URL and Redirect URLs. Candidate callback for main Preview: `https://mln-public-website-review-git-main-helios-1217.vercel.app/api/admin/auth/callback`. Confirm the deployed origin/callback is registered exactly; do not add unrestricted wildcards. Do not send a sign-in email. Expected: allowed callback and a Site URL that does not redirect to localhost. Blocks main Preview authentication; not the current Sprint 2 demo. Estimated 5 minutes. Revert only the exact entry if a change was made in error.
- [ ] **OA-03 · P1 · Confirm Sprint 3 Preview protection before wider sharing.** The deployment is Ready at `0e875fac3b02a43d07ce843880774934982f8e89` in Vercel Preview. The branch alias is https://mln-public-website-review-git-codex-sprint-3-ba4b92-helios-1217.vercel.app/. Vercel project → Deployments → open the latest `codex/sprint-3-ceo-review` Preview → verify Standard Protection / Require Log In remains enabled. The deployed page rendered in an existing browser session, which does not establish what a fresh unauthenticated visitor sees. Do not change protection settings. Blocks external Sprint 3 review if not protected; not the protected Sprint 2 demo. Estimated 3 minutes.

## B. Authentication and environment verification

- [ ] **OA-04 · P0 · Authorize one fresh staff sign-in email only if needed.** First confirm OA-01/OA-02 and that the staff user is already invited. Then explicitly authorize one email to the intended staff account. Never provide its link/code to Codex. Expected: you open the link yourself and report whether the CMS opens. Blocks authenticated main Preview validation; existing Sprint 2 demo may remain usable.
- [ ] **OA-05 · P0 · Verify runtime Supabase association.** After sign-in, use an owner-controlled, secure runtime/deployment inspection to confirm the server-side Preview uses development ref `gmyjoupodijucedxhfgs`, without exposing keys or adding a public diagnostic endpoint. Current owner confirmation is configuration evidence only. If no safe method exists, keep this as a launch blocker. Estimated 10–20 minutes with Vercel/Supabase access.

## C. Hosted acceptance testing approvals

- [ ] **OA-06 · P1 · Approve a lower-role test plan or defer it.** Name temporary development-only accounts, roles, test window, and removal owner before any hosted account/role changes. No production accounts. Blocks live role acceptance, not the CEO demo.
- [ ] **OA-07 · P1 · Authorize a bounded development cache/content test if desired.** Specify the development project and authorize exact synthetic content/media creation and cleanup. No real inquiry emails. Expected: publish/update/archive/schedule and invalidate checks with exact test record IDs. Blocks hosted mutation-based ISR acceptance and launch confidence.
- [ ] **OA-08 · P1 · Inquiry activation decisions.** Name business mailbox/owner, provider, response/retry operator, legal/privacy approver, approved notice/version/contact, and retention procedure. Only then configure inquiry settings and separately authorize an email test. No customer email test is requested now. Blocks inquiry activation and launch.

## D. CEO demonstration requirements

- [ ] **OA-09 · P1 · Use the protected Sprint 2 demo candidate:** https://mln-public-website-review-git-codex-sprint-2-beadf9-helios-1217.vercel.app. Keep the review banner visible and walkthrough read-only. Do not modify content, staff, inquiries, media, or submit the form. Estimated 10–15 minutes. The main Preview is not the demo replacement until OA-01–OA-05 and read-only checks pass.
- [ ] **OA-10 · P1 · Record the CEO’s actual comments and decisions** in `docs/sprint-3-ceo-review.md`, including reviewer/role/date and the precise page/workflow. No feedback or revision is recorded yet.

## E. Management and company IT decisions

- [ ] **OA-11 · P1 · Assign content owner and approver; provide approved copy, product/service claims, bulletins, official images/logo, usage rights/credits/alt text, and public contact details.** Blocks final content acceptance and production launch.
- [ ] **OA-12 · P1 · Legal/privacy owner supplies approved public privacy notice and approves inquiry purpose, data fields, contact, and retention/deletion procedure.** No policy is inferred. Blocks inquiries and launch.
- [ ] **OA-13 · P1 · Company IT confirms member-system boundary and any future integration requirements.** No member-system changes are in scope. Blocks only member portal integration; website may remain separate.
- [ ] **OA-14 · P0 · Name company owners for GitHub/Vercel/Supabase/domain, billing, MFA/recovery, incident response, backups, and release monitoring.** Buy/register no domain until company process approves. Blocks production ownership and launch.
- [ ] **OA-15 · P0 · Explicitly approve production launch only after all technical, content, privacy, security, backup, domain, and operational gates pass.** No launch or production deployment is currently approved.

## F. Optional improvements

- [ ] **OA-16 · P2 · Run formal Lighthouse and axe checks in an approved browser** and complete keyboard/screen-reader/contrast review. Current local HTTP timings are not Lighthouse metrics. Blocks formal accessibility/performance acceptance; not the protected read-only CEO demo.
- [ ] **OA-17 · P2 · Set MLN-approved maintenance cadence** for access review, dependency updates, backup restore tests, published content review, monitoring, and incident drills.

## Dependency order and rollback

Complete OA-01 and OA-02 before OA-04/OA-05; complete OA-14 before any production setup; finish OA-11/OA-12/OA-13 and technical acceptance before OA-15. The existing Vercel Production branch is `release/production`; do not change its tracking or push to it as part of review. If a dashboard change was unintended, restore only the exact previous value and verify it before any redeployment. Never paste credentials into this checklist.
