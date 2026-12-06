# MLN CMS Administrator Guide

This guide describes current role boundaries; it does not grant permission to change hosted accounts or settings.

## Roles

- **Super Administrator:** full CMS control, including staff role assignment and system settings.
- **Administrator:** manage public content, approvals, and media; no system or role settings.
- **Moderator:** review and publish authorized submissions; no system or role settings.
- **Content Editor:** create/edit content and submit it for review.

Inquiry access and retry are restricted to the Super Administrator in the current permission model. Server APIs enforce authorization; hiding a UI control is not the security boundary.

## Safe operating practices

- Verify the target environment and content record before making changes.
- Use the review workflow; preview the public route before publication.
- Use unique descriptive titles and approved media; do not put secrets or personal/member data in public fields.
- Prefer archive when a record should be retired and policy permits it. Permanent deletion needs explicit authorization and exact record identification.
- Do not create staff users or change roles without the company owner’s authorization and a named access plan.
- Do not change Supabase, SMTP, Vercel, or privacy configuration from the CMS.

## Troubleshooting

For setup-required or sign-in failures, check approved environment/auth configuration with the owner. For media upload failures, verify permitted format, file size, metadata, and role. For a notification stuck in processing, wait for the lease/recovery path and check logs before retrying. Because email may have been accepted before a persistence failure, retries can duplicate delivery.

Use the separate developer handover and incident guide for technical escalation. Never request secrets or magic links from staff.
