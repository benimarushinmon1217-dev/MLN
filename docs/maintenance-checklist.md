# MLN Website Maintenance Checklist

The cadence and owners below require MLN approval; this list does not establish policy.

## Before each release

- [ ] Review the full source diff and lockfile changes.
- [ ] Run lint, TypeScript, automated tests, production build, npm audit, and `git diff --check`.
- [ ] Verify no `.env*`, tokens, customer data, or test records are committed.
- [ ] Confirm branch, source SHA, environment classification, and required approvals.
- [ ] Review database migrations and backup/recovery plan separately.
- [ ] Check representative public pages, staff sign-in, role gates, and error states.

## Periodic review — schedule to be set by MLN

- [ ] Review staff access and remove only accounts authorized by MLN.
- [ ] Review dependencies and security advisories.
- [ ] Verify backup completion and restoration procedure.
- [ ] Review Vercel/Supabase ownership, access recovery, and billing/renewal contacts.
- [ ] Review inquiry mailbox/provider health only after inquiry service is approved and active.
- [ ] Review published/scheduled content and asset rights according to MLN policy.
- [ ] Recheck accessibility, performance, SEO, and cache behavior after meaningful changes.

## Secrets and recovery

Rotate credentials only through the account owner’s secure control panel and approved schedule. Keep secrets out of Git, logs, issue comments, browser screenshots, and support messages. Do not improvise retention or deletion rules; follow the approved company policy.
