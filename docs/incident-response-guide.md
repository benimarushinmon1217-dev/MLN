# MLN Website Incident Response Guide

**Status:** Prepared for review. MLN must name the incident lead, response contacts, severity criteria, notification obligations, and record-retention rules before production launch.

## Initial response

1. Record time, affected environment, deployment SHA/ID, symptoms, and observed impact.
2. Protect evidence and avoid exposing personal data, tokens, cookies, or credentials.
3. Stop ongoing release activity if a deployment or migration may be involved.
4. Notify the MLN-designated technical and business owners through approved channels.
5. Do not access the private member system or production database unless separately authorized.

## Security or data concern

- Restrict further access using owner-controlled account settings; do not disable protection broadly.
- Preserve relevant logs and audit records under MLN’s approved policy.
- Credential rotation and notifications must be directed by the appropriate account, legal/privacy, and IT owners.
- Do not speculate about impact or make external statements without MLN approval.

## Availability or release issue

Follow [the rollback runbook](./rollback-runbook.md), and confirm environment/branch before rollback. Database recovery requires an explicit decision by its owner; do not automatically reverse migrations or delete data.

## Closure

Record verified root cause, scope, response, recovery, and follow-up owners. Distinguish confirmed facts from hypotheses. Update tests/runbooks after an approved fix.
