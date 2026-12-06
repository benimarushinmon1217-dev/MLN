# Sprint 3B Hosted Acceptance Plan

This is a plan only. No hosted records, staff assignments, emails, or settings were changed for this checkpoint. Target every hosted test exclusively at the protected Sprint 3 Preview and development Supabase project `mln-public-website-dev` (`gmyjoupodijucedxhfgs`). Stop if the selected deployment or project reference cannot be confirmed. Production reference `kzeihwfkefdsalimbrkq` and the private MLN IT member system are out of scope.

## Owner approvals before a hosted run

1. Confirm the Preview URL, deployment commit, and development project reference for the run.
2. Approve two distinct temporary development staff identities and their roles: one `content_editor` and one `moderator`. Supply/confirm the account addresses and the test window. Do not change the Super Administrator. Role assignment and account cleanup must use the normal CMS controls and be explicitly approved.
3. Approve creation, editing, submission, publication, scheduled publication/unpublication, archival, and final deletion of the single synthetic bulletin below, plus upload, association, replacement, and removal of its optional synthetic image. These permissions cover only identifiers recorded in that run’s manifest.
4. Confirm who will remove the temporary role assignments/accounts after the test. Preserve all pre-existing records, accounts, and archived content.

No inquiry submission, notification retry, SMTP test, or real sign-in email is part of this plan. Each requested authentication email requires separate authorization. Do not run against Production.

## Synthetic records and evidence manifest

Generate a short random run id (for example, `R7K4`; do not reuse an earlier run id) and create exactly one bulletin:

- Title: `S3B QA Bulletin — 2026-12-06 — <run-id>`
- Slug: `s3b-qa-bulletin-20261206-<run-id>`
- Category: `Announcement`
- Summary/body: clearly marked synthetic test text; no real names, personal data, contact details, or unapproved company claims.
- Optional image filename: `s3b-qa-media-20261206-<run-id>.png`, generated solely for testing, with alt text `Synthetic Sprint 3B test image` and rights note `Generated test asset; not an MLN company or third-party asset.`

Immediately record the generated content UUID, any media metadata UUID, exact storage bucket/path, actor role, timestamps, action responses, and public URLs in a run manifest outside the repository. Never guess IDs or delete by title/slug alone. Cleanup may target only the captured UUIDs and exact storage path created in this run.

## Minimal role acceptance

Using separate browser profiles/sessions for the two approved development accounts:

1. As `content_editor`, verify content/media lists load; create and edit the synthetic draft; submit it for review. Verify publish, archive, delete, inquiry, and role-management actions are denied server-side (expected 403) and do not change data.
2. As `moderator`, verify the submitted item is visible; publish it and later archive it. Verify delete, inquiry, and role-management actions are denied server-side (expected 403).
3. Confirm the Super Administrator role remains unchanged. Capture response status and audit trail for each allowed/denied action; do not rely on hidden/disabled buttons alone.

## Content, cache, and scheduled visibility

1. As editor create/edit/submit the one synthetic bulletin. Confirm it is absent from anonymous public listing and detail routes while draft/in review.
2. As moderator publish it. Confirm public listing, detail page, and homepage surfaces reflect it. Edit the text through the authorized workflow and republish; request those same routes immediately and verify fresh content.
3. With approval, schedule publication a few minutes ahead. Check it remains hidden before the scheduled timestamp and appears after it; sample listing and detail routes around the boundary.
4. Schedule unpublication a few minutes later. Check visibility before and after the timestamp. Because public pages use a 60-second ISR window and scheduled visibility also depends on database time/policies, allow up to 60 seconds after the scheduled boundary for cached pages to converge; record exact request times and responses.
5. Archive the item and confirm it is absent from public listing/detail and homepage. Finally delete only the captured synthetic content UUID and verify it is absent from the CMS list and public routes.

## Media and cleanup

If image coverage is approved, upload the generated PNG, verify its metadata and private/public visibility according to approval state, associate it with the bulletin, replace it once with a second generated test-only PNG if replacement semantics need coverage, and verify the published presentation. Remove only the exact synthetic objects and metadata UUIDs recorded in the run manifest. Verify each is absent afterward. Do not touch the earlier archived media record or any company asset.

After content/media checks, use the CMS's normal deletion controls for the captured synthetic records and remove only the temporary staff role assignments/accounts explicitly approved for this run. Verify the synthetic UUIDs and object paths are absent and sample unrelated content/media remains unchanged. Preserve required audit events; do not erase logs. If any generated asset is referenced by an unrelated record, stop cleanup and escalate.

## Completion evidence

Attach the run manifest, HTTP results for allowed and denied actions, public route observations with timestamps, exact cleanup verification, and the final `git`/Preview commit used. Record any skipped tests and reason. This plan does not establish a privacy/retention policy or production readiness.
