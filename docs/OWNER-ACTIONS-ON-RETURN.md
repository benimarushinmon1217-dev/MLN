# MLN Owner Actions on Return

Use this as the single return checklist. No secrets, passwords, authentication codes, or magic links should be sent to Codex. Priorities: P0 blocks safe technical validation; P1 blocks broader acceptance; P2 blocks management/production decisions.

## A. Immediate technical actions

- [x] **OA-01 · P0 · Check Preview deployment environment association (owner-confirmed).** On 2026-12-06, the owner confirmed by Vercel dashboard screenshots that `SUPABASE_SECRET_KEY`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `MLN_PUBLIC_CMS_ENABLED=true`, and `NEXT_PUBLIC_SUPABASE_URL` are present and scoped to Preview; the URL points to development ref `gmyjoupodijucedxhfgs`. The owner confirmed no production database override in prior dashboard review. Secret values were not copied. This is owner-confirmed configuration evidence; see OA-05 for live request evidence and its deployment-attribution limit.
- [x] **OA-02 · P0 · Check Preview auth redirect allowlist (owner-confirmed and callback-tested).** On 2026-12-06, the owner confirmed the exact Sprint 2, main, and Sprint 3 callback URLs are in the development Supabase redirect allowlist and the Sprint 2 Site URL is unchanged. Safe no-code GETs to all three deployed callback routes returned to `/admin?auth=failed` on their own exact stable Preview origin. This verified deployed callback origin selection without sending email or exchanging an auth code. No wildcard was added.
- [ ] **OA-03 · P1 · Confirm Main and Sprint 3 Preview protection in a fresh unauthenticated context.** The Preview pages rendered in the existing integrated browser, so that session cannot establish what a fresh visitor sees. Earlier owner confirmation says Standard Protection / Require Log In is enabled; no contradictory evidence appeared, but this session did not independently inspect Vercel protection settings or test a fresh unauthenticated request. Do not change protection settings. Keep the Sprint 3 URL internal until this is checked.

## B. Authentication and environment verification

- [x] **OA-04 · P0 · One staff sign-in and authenticated Preview session.** The owner authorized one request to the invited staff account. The Sprint 3 form displayed its generic send-failure message; after handoff, the owner completed sign-in and the Preview `/admin` showed an authenticated Super Administrator session. The specific email/link cannot be independently attributed, and no second request was made. Do not share links or codes.
- [ ] **OA-05 · P0 · Complete deployment-attributed runtime Supabase association.** Source uses the server-side `NEXT_PUBLIC_SUPABASE_URL`; read-only development logs show successful Node reads for published products and bulletins at `https://gmyjoupodijucedxhfgs.supabase.co` within seconds of a Sprint 3 Preview reload. Owner also confirms the Preview variable points to this project and no Production override is configured. Logs do not carry a Vercel deployment/branch identifier, so exact deployment attribution and absence of all possible Production access are not independently proven. Do not add a public diagnostic endpoint or expose keys. For full closure, inspect the selected Preview's server runtime configuration/logs in Vercel without copying values.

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

- [ ] **OA-16 · P2 · Run formal Lighthouse and axe checks in an approved browser** and complete keyboard/screen-reader/contrast review. On 2026-12-06, a browser spot check found one intentionally decorative image with `alt=""`, all other sampled homepage images had nonempty alt text, mobile body width matched the 320px viewport (318px client width), mobile navigation opened with all six links, theme toggle switched dark→light→dark, and sampled console logs had no warnings/errors. No Lighthouse, axe, contrast, keyboard, or screen-reader audit was available; do not claim formal acceptance. Blocks formal accessibility/performance acceptance; not a read-only CEO demo.
- [ ] **OA-17 · P2 · Set MLN-approved maintenance cadence** for access review, dependency updates, backup restore tests, published content review, monitoring, and incident drills.

## Dependency order and rollback

Complete OA-01 and OA-02 before OA-04/OA-05; complete OA-14 before any production setup; finish OA-11/OA-12/OA-13 and technical acceptance before OA-15. The existing Vercel Production branch is `release/production`; do not change its tracking or push to it as part of review. If a dashboard change was unintended, restore only the exact previous value and verify it before any redeployment. Never paste credentials into this checklist.

## Sprint 3B authenticated read-only update (2026-12-06)

The user completed staff authentication on the Sprint 3 branch Preview. The CMS showed the Super Administrator role, four recent content records (two archived development tests and two published products), one archived media record, and an empty inquiry queue. Expanding “More tools” showed the staff access and Super Administrator-only inquiry sections. No controls that create, edit, publish, delete, change roles, or retry email were used. Sampled CMS browser console logs contained no warnings or errors.

This verifies the authorized Super Administrator's deployed CMS view only. Lower-role permissions and actions remain untested; request an approved development-only test account/plan before changing any role or account. OA-05 remains open because available Supabase logs lack Vercel deployment attribution. OA-03 remains open because no fresh unauthenticated protection test was performed.

The reviewed development Auth logs show an `otp_disabled` response (HTTP 422) for the first authorized sign-in request. A later request had no logged error and the owner reached the CMS, but the session cannot be conclusively attributed to the first request. The login endpoint's old generic copy incorrectly implied an invite problem for this provider configuration error; a local, tested message mapping now directs staff to the administrator. No further email was sent or Auth setting changed. Before hosted lower-role/content testing, obtain the approvals listed in [the acceptance plan](./sprint-3b-hosted-acceptance-plan.md).

## December 6 owner actions

For the management walkthrough, privately supply authorized guest access from the chosen Preview deployment's Share menu. Preserve existing roles and QA records for the remaining acceptance checks. Record official content, access ownership, privacy and launch decisions in the [management checklist](./management-approval-checklist.md).
