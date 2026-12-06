# Production Rollback Runbook (Future Use)

**Status:** Planning only. No production rollback or deployment action is authorized.

## Triggers to evaluate

Use the release owner’s approved incident thresholds. Candidate triggers include a failed production smoke test, unauthorized access, material data exposure, broken staff authentication, public content corruption, sustained availability failure, or an unsafe database migration. Management must define thresholds and decision authority before launch.

## Application rollback

1. Incident lead records the affected deployment ID, source SHA, symptoms, and time window.
2. Stop further release activity. Do not push to `release/production` until incident lead approves.
3. Use the Vercel owner’s documented rollback to the last approved Production deployment; verify that the rollback target is actually Production and that access protection is unchanged.
4. Run the approved public/staff smoke checks and inspect logs.
5. Preserve evidence and prepare a reviewed fix on a development branch.

## Database or content incident

- Do not automatically reverse a migration. Prefer a reviewed forward fix unless the database owner explicitly approves a restore or rollback.
- Confirm backup point and impact before any recovery. A restore can discard writes made after that point; only the data owner may authorize it.
- Preserve required audit evidence and follow MLN-approved privacy/retention instructions.
- Do not delete content or accounts as an improvised rollback.

## Recovery and closure

Document incident timeline, scope, customer/staff impact, recovery actions, remaining risks, and approvals. Rotate credentials only through the authorized account owner’s secure process if exposure is suspected. Never place secrets in this runbook, chat, PRs, or logs.
