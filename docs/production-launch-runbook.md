# Production Launch Runbook (Future Use)

**Status:** Prepared for review; no production action is authorized. Do not execute until MLN management gives separate written production approval.

## Pre-launch gates

- [ ] Management approves final public text, product/service claims, official assets, credits, alt text, SEO text, and bulletins.
- [ ] Legal/privacy owner approves the privacy notice, contact, inquiry data use, and retention procedure.
- [ ] Operations owner approves inquiry mailbox, provider, response SLA/ownership, monitoring, and retry procedure.
- [ ] Company IT confirms the private member-system boundary and any proposed integration separately.
- [ ] Company owns GitHub, hosting, domain, billing, MFA/recovery, and incident response.
- [ ] Preview and Production environment variables are reviewed by name and verified against the intended Supabase project; never copy production secrets into Preview.
- [ ] Production database backup/restore is verified; migration SQL is reviewed, dry-run output has no unexpected changes, and rollback/forward-repair plan is accepted.
- [ ] Staff accounts and roles are approved, provisioned by the owner, and tested in an authorized non-production environment.
- [ ] Security, accessibility, performance, cache/ISR, SEO, and smoke-test acceptance are approved.
- [ ] Rollback owner, triggers, and deployment target are confirmed.

## Launch day — only after approval

1. Confirm the exact source commit, approved release tag, branch, change review, and clean checks.
2. Verify the Vercel Production branch and deployment target; never push from a review branch to Production.
3. Confirm production environment configuration and database ref using an owner-controlled secure dashboard. Do not reveal values in logs or chat.
4. Confirm backups and restore point; apply only separately approved migrations through the documented release process.
5. Verify the canonical domain and TLS configuration under company DNS ownership.
6. Deploy the explicitly approved commit; observe build, health, logs, and smoke checks.
7. Validate public routes, staff sign-in, authorization, inquiry state, content, cache behavior, and security headers.
8. If a launch gate fails, stop rollout and follow [the rollback runbook](./rollback-runbook.md).

## Post-launch

- Monitor availability, errors, email delivery, storage/database health, and security events.
- Reconcile any failed migration or cache invalidation before retrying.
- Record release SHA, deploy ID, approvals, verification evidence, and incidents.
- Review access, backups, dependencies, and content on the cadence MLN approves.

## Engineering preflight

Run `npm ci` and then `npm run verify:release`. The verifier uses a reserved HTTPS origin, disables CMS fetching, and clears Supabase credentials in the child process. It runs the same lint, TypeScript, regression, build, dependency, and local HTTP checks used by the Verify workflow. The HTTP check starts a loopback server that exits when the checks finish. Google Fonts and the npm audit require network access.

The migration check covers filenames, unique versions and nonempty files. Apply the migration chain to a disposable Supabase instance before assessing schema and RLS readiness. Rehearse backup restoration there with synthetic rows and files. Confirm database row counts, policy behavior and storage object readability after restore. Save only the evidence and dispose of the fixture instance once verified.

Keep the full migration and restore rehearsal separate from CI. Obtain company ownership, approved content, privacy and retention decisions, and infrastructure authorization before provisioning production. Establish a validated recovery point before any separately approved migration. Review the rollback runbook and obtain explicit launch approval before switching live traffic.

All production actions remain prohibited until explicit launch approval.

## Sprint 4 entry dependencies

1. Obtain management sign-off on company account ownership, commercial hosting eligibility, approved content, staff assignments, domain and launch authority.
2. After separate authorization, establish company-controlled domain, DNS, hosting and database responsibilities. Review environment isolation, migration and rollback plans before applying anything.
3. Replace review copy with approved content, onboard permanent staff, and verify backup restoration, roles and production security.
4. Bring inquiries online only after privacy, retention, recipient ownership and SMTP verification are approved.
5. Record the release and rollback checkpoints and obtain explicit launch authorization.
