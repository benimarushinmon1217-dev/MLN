# Public-content CMS architecture

**Current architecture:** Supabase is the interim backend for the public website CMS and customer inquiries, as directed in the updated MLN website architecture. This supersedes the provider-neutral options and previous “provider unselected” recommendation in earlier project planning.

## Boundaries

- CMS identity and content concern only public company content and approved media.
- Customer inquiry contact details/messages have their own private table, strict grants, retention schedule, and server-only access.
- Membership identities, authentication, SSO, networking, private dashboards, member APIs, and member transactions remain with MLN IT and are not represented in this Supabase schema.
- Product/service presentation reads data through the existing `PublicContentSource` adapter. A future API can replace the backend adapter without making the public layout depend on a vendor response shape.

## Current implementation

The migration, role policies, RLS, private media bucket, audit triggers, expiry scheduler, invite-only Auth settings, content workflow, public published-content adapter, staff UI, contact form/API, and setup requirements are detailed in [Phase 4B CMS and inquiry handover](./phase-4b-cms-foundation.md). Database tables and role claims are source-controlled; migrations are not yet applied to a hosted database.

The four CMS roles are `super_admin`, `administrator`, `moderator`, and `content_editor`. Authorization uses signed Supabase `app_metadata.cms_role`, with database RLS enforcing the same separation. Editors cannot publish or administer staff. Only the Super Administrator can invite staff/assign roles/configuration permissions. Public and member visitors receive no CMS account.

## Future MLN IT integration

Keep API, member sign-in redirect, and product synchronization behind independent adapters. Do not store member data in Supabase, do not connect to nonexistent APIs, and do not migrate CMS data into a future IT system automatically. Evaluate account ownership, data residency, identity/SSO, exports, backups, role mapping, security controls, outage behavior, and cutover/rollback with MLN before any migration.

No future MLN IT technology or API contract is assumed. The official member login/sign-up controls remain disabled pending their official portal and redirect destinations.
