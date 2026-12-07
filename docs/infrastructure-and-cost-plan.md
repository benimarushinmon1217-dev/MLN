# MLN Production Infrastructure and Cost Plan

**Status:** Planning only. No service, plan, domain, or ownership decision is approved here.

## Minimum viable production arrangement

- Company-owned GitHub repository and Vercel project with named administrators and recovery contacts.
- Company-controlled domain and registrar/DNS ownership.
- A separately managed production Supabase project with backups, restricted administrative access, and reviewed migrations.
- A company-approved transactional email provider and monitored business mailbox before inquiries are activated.
- Preview isolated to development Supabase; Production isolated to the separately managed production project. Verify the effective runtime association without exposing credentials.
- Documented incident owner, deployment reviewer, backup/recovery owner, and billing owner.

## Recommended production arrangement

Use organization-owned accounts, multi-person administrative access, least privilege, MFA chosen by MLN, documented key rotation, reviewed environment separation, tested backups/restores, monitoring/alerting, and staged production changes. Establish appropriate retention and privacy procedures only after MLN legal/privacy owners approve them.

## Future scaling options

Evaluate higher-capacity hosting/database, redundant transactional email, external monitoring, and formal support only if expected traffic, operational needs, and commercial-use terms justify them. These are options, not present requirements or commitments.

## Cost categories requiring current official quotes

- Domain registration and renewal.
- Hosting plan and commercial-use eligibility.
- Database compute, storage, backups, and egress.
- Transactional email volume and deliverability features.
- Monitoring, incident alerting, and support.
- Ongoing maintenance and recovery testing.

No prices are included because plan eligibility and current pricing have not been independently verified for MLN's intended account ownership and usage. Do not purchase or upgrade services without management approval.

## Decisions needed

Name the organization that owns each account, payment method/budget approver, recovery contacts, operational administrators, and renewal reminders. Decide whether the member login/signup controls remain disabled until MLN IT approves any separate integration.
