# Sprint 3B Hosted Acceptance Plan

This is a plan only. No hosted records, staff assignments, emails, or settings were changed for this checkpoint. Target every hosted test exclusively at the protected Sprint 3 Preview and development Supabase project `mln-public-website-dev` (`gmyjoupodijucedxhfgs`). Stop if the selected deployment or project reference cannot be confirmed. Production reference `kzeihwfkefdsalimbrkq` and the private MLN IT member system are out of scope.

## Owner approvals before a hosted run

1. Confirm the Preview URL, deployment commit, and development project reference for the run.
2. Approve three distinct temporary development staff identities and roles: one `content_editor`, one `moderator`, and one `administrator`. Supply/confirm the account addresses and test window. Use the existing Super Administrator session for the Super Administrator checks; do not change that account. Role assignment and account cleanup must use the normal CMS controls and be explicitly approved. If authentication emails are needed, approve those separately before any send.
3. Approve creation, editing, submission, review, publication, scheduled publication/unpublication, archival, and final deletion of exactly one synthetic bulletin below. This authorization covers only the generated bulletin UUID recorded in that run’s manifest. Media, inquiry, SMTP, and email workflows are excluded.
4. Confirm who will remove the temporary role assignments/accounts after the test. Preserve all pre-existing records, accounts, and archived content.

No inquiry submission, notification retry, SMTP test, or real sign-in email is part of this plan. Each requested authentication email requires separate authorization. Do not run against Production.

## Synthetic records and evidence manifest

Generate a short random run id (for example, `R7K4`; do not reuse an earlier run id) and create exactly one bulletin:

- Title: `S3B QA Bulletin — 2026-12-06 — <run-id>`
- Slug: `s3b-qa-bulletin-20261206-<run-id>`
- Category: `Announcement`
- Summary/body: clearly marked synthetic test text; no real names, personal data, contact details, or unapproved company claims.
Immediately record the generated content UUID, actor role, timestamps, action responses, and public URLs in a run manifest outside the repository. Never guess IDs or delete by title/slug alone. Cleanup may target only the captured UUID created in this run.

## Minimal role acceptance

Use separate browser profiles/sessions for the three approved temporary development accounts and the existing Super Administrator session. Confirm the server-side response for each permission check; hidden or disabled controls alone are insufficient.

1. As `content_editor`, verify the content list loads; create/edit the single synthetic draft and submit it for review. Verify publish, archive, delete, inquiry access, and role management are denied server-side (expected 403) without changing data.
2. As `moderator`, verify the submitted item is visible, review it, publish it, and later archive it. Verify content deletion, inquiry access, and role management are denied server-side (expected 403).
3. As `administrator`, verify content create/edit/review/publish/archive and media management permissions against only the synthetic bulletin workflow. Verify inquiry access, role management, and system configuration are denied server-side (expected 403). Defer its permitted content-delete check until the final cleanup step, so the record remains available for the other role and cache tests. Do not create or alter staff assignments beyond the three temporary test roles.
4. In the existing `super_admin` session, verify the role-gated staff and inquiry panels render. Avoid unrelated records and do not change any staff role. Confirm the Super Administrator role and account remain unchanged.
5. Capture status codes and audit events for allowed/denied actions. Do not test media mutation, inquiries, or role-management writes in this run.

## Content, cache, and scheduled visibility

1. As editor create/edit/submit the one synthetic bulletin. Confirm it is absent from anonymous public listing and detail routes while draft/in review.
2. As moderator publish it. Confirm public listing, detail page, and homepage surfaces reflect it. Edit the text through the authorized workflow and republish; request those same routes immediately and verify fresh content.
3. With approval, schedule publication a few minutes ahead. Check it remains hidden before the scheduled timestamp and appears after it; sample listing and detail routes around the boundary.
4. Schedule unpublication a few minutes later. Check visibility before and after the timestamp. Because public pages use a 60-second ISR window and scheduled visibility also depends on database time/policies, allow up to 60 seconds after the scheduled boundary for cached pages to converge; record exact request times and responses.
5. Archive the item and confirm it is absent from public listing/detail and homepage. Then run the separate final cleanup step below.

## Cleanup

Media is excluded from this bounded acceptance run. A separate approval is required before uploading, associating, replacing, or removing any media.

After all role and cache checks, use the Administrator's authorized deletion control for only the captured synthetic bulletin UUID, then verify it is absent from the CMS list and public routes. Remove only the three temporary development role assignments/accounts explicitly approved for this run. Verify sample unrelated content remains unchanged. Preserve required audit events; do not erase logs. Do not delete any pre-existing content, archived test item, staff account, or media object.

## Completion evidence

Attach the run manifest, HTTP results for allowed and denied actions, public route observations with timestamps, exact cleanup verification, and the final `git`/Preview commit used. Record any skipped tests and reason. This plan does not establish a privacy/retention policy or production readiness.

## Executed on December 6, 2026

The new Editor bulletin is `49e1bef3-61ff-4d12-8b48-3344beef1c2d`, slug `mln-qa-editor-ownership-20261206-run1`. The development database confirms the signed-in Editor owns it. Audit events on December 6 (UTC) show creation at 15:02:53, draft edit at 15:03:27, submission at 15:03:38 and a review edit returning it to draft at 15:03:50. The public detail page showed 404. HTTP write status codes were not captured. The Editor has completed the positive workflow.

The original bulletin `0735a5d9-fb9b-4928-8e15-9b4f90fc5e86` remains archived. Its development audit events record scheduled unpublication for 13:23 UTC and a later scheduled publication for 13:28 UTC. The earlier hosted tests cover publication and removal. Request-by-request cache headers and regeneration latency remain unmeasured.

The live assignments agree with the owner's later swap. Benima is Administrator, Film is Moderator, and the university account is Editor. The original owner is the permanent Super Administrator. Retain both bulletins and all three temporary identities until outstanding role and cache checks conclude. Cleanup has not occurred.

## December 8 main Preview Administrator run

The current development Administrator session rendered the CMS and received Forbidden from the staff and inquiry APIs. On the main Preview, the Administrator submitted the existing Editor-owned bulletin `49e1bef3-61ff-4d12-8b48-3344beef1c2d` for review, scheduled publication for 05:02:00 UTC and scheduled unpublication for 05:04:00 UTC. A read-only development query confirmed both timestamps.

| UTC browser observations | Detail | Bulletin listing | Home |
|---|---|---|---|
| 05:00:22–26 | 404 page | Hidden | Hidden |
| 05:02:00–02 | 404 page | Hidden | Hidden |
| 05:02:05–07 | Visible | Visible | Visible |
| 05:03:57–58 | Visible | Visible | Visible |
| 05:04:01–07 | Visible | Visible | Visible |
| 05:05:06–08 | Visible | Visible | Visible |
| 05:05:10–12 | 404 page | Hidden | Hidden |
| 05:05:21–25 after archival | 404 page | Hidden | Hidden |

Publication was visible across all three routes within seven seconds of the scheduled boundary. Scheduled removal converged within 72 seconds. These are sampled browser render times. The browser output did not expose HTTP response headers, so the specific cache layer responsible for the lag remains unverified. Archival was confirmed in the CMS at 05:05:19 UTC after scheduled removal. Both synthetic bulletins and the temporary identities remain available for the outstanding role tests.
