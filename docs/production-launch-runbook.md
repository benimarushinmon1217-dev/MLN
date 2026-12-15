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

## Disposable database rehearsal

Run this on a workstation with a working Docker Linux engine, the repository's Supabase CLI, and PostgreSQL 17 client tools. Use a new temporary directory named for the rehearsal. Copy only `supabase/config.jsonc` and `supabase/migrations/` into its `supabase/` folder. Change the copied `project_id` to a unique rehearsal name and check that all configured ports are free. Keep project link files and hosted credentials outside the rehearsal directory.

1. From the temporary directory, run `supabase start`, `supabase db reset`, and `supabase migration list`. With CLI 3.5.0 these commands target the local stack by default. Inspect the local connection address privately with `supabase status` and check that it uses loopback before proceeding.
2. Use `psql` against that loopback connection to review `pg_policies` for CMS and inquiry tables and the CMS storage bucket. Check the publication time constraint, notification attempt UUID and validated sending constraint in `pg_constraint` and `information_schema.columns`. Create synthetic fixtures with local identities. Record whether anonymous users can see only published records within their visibility window and whether the staff roles match the documented matrix.
3. To rehearse the last upgrade, reset the disposable stack to `supabase db reset --version 20261204143000`. Insert synthetic records that represent the old schema, then run `supabase migration up` and `supabase migration list` in the same directory. Verify record preservation and the new sending constraint.
4. Dump synthetic data using PostgreSQL 17 `pg_dump --format=custom --file rehearsal.dump <loopback-source-url>`. Create a fresh local database inside the disposable PostgreSQL instance and use `pg_restore --exit-on-error --dbname <loopback-restore-url> rehearsal.dump`. Verify both URLs use loopback and have distinct database names. Compare the fixture rows, migration history and policies with `psql`. Rehearse storage object backup separately by downloading and restoring a synthetic object through the local Storage API, then compare its checksum.
5. Record each command, exit result and observed assertions. Stop the disposable stack using `supabase stop` from that directory. Keep fixture dumps private and remove them after recording the results.

On December 8 both local Docker named pipes were absent and no standalone PostgreSQL client was available on PATH. Static inspection confirmed the five tracked migrations are ordered and nonempty, the role policies follow creation of their tables, and the final migration validates its new sending constraint. Database execution and restore remain unverified.

The follow-up host check confirmed Docker Desktop is installed and Docker CLI 29.10.1 is available. Neither Docker context exposed a daemon. Outside the sandbox, WSL reported version 2 as the default, no installed distributions, and an inability to start WSL2 because virtualization was unavailable. Check firmware virtualization and Windows Virtual Machine Platform, then verify the Linux Docker engine with `docker info` and `docker ps`. A separate workstation with a working Linux container engine is also suitable for this rehearsal.

## Sprint 4 entry dependencies

1. Obtain management sign-off on company account ownership, commercial hosting eligibility, approved content, staff assignments, domain and launch authority.
2. After separate authorization, establish company-controlled domain, DNS, hosting and database responsibilities. Review environment isolation, migration and rollback plans before applying anything.
3. Replace review copy with approved content, onboard permanent staff, and verify backup restoration, roles and production security.
4. Bring inquiries online only after privacy, retention, recipient ownership and SMTP verification are approved.
5. Record the release and rollback checkpoints and obtain explicit launch authorization.
