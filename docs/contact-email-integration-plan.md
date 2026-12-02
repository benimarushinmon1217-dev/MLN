# MLN Public Website — Contact Email Integration Plan

**Status:** Specification only. The current contact form is client-side validation only; it does not send, email, or store submissions.

## Scope and boundaries

This proposal covers future public inquiries only. It does not create member messaging, authentication, accounts, private member data, a database, or an alternate route into the MLN member system. No provider, API route, credentials, or external service has been configured.

## Recommended flow

After MLN approves the inquiry purpose, privacy notice, provider, and recipient:

1. The existing form submits to a same-origin server endpoint (for example, a Next.js Route Handler) using a minimal, documented request schema.
2. The server independently validates and normalizes every field. Client validation remains a usability feature, not a security boundary.
3. The server applies approved anti-abuse controls and sends the message through an MLN-approved email delivery service.
4. The sender identity uses an MLN-controlled, verified domain. The submitter's verified/validated address may be used as `Reply-To`, not as the trusted sender.
5. The endpoint reports success only when the provider accepts the request. Provider acceptance is not a guarantee of delivery.
6. The UI displays distinct validation, sending, accepted, and failure states; a failure must never appear as success, and users can retry without losing their entered values where practical.

No persistent inquiry database is recommended by default. If MLN requires retention, case management, or attachments, document the purpose, data owner, access roles, retention/deletion policy, and security review before designing storage.

## Provider decision

First ask MLN IT whether an existing MLN-controlled email delivery service is approved for public inquiries. If none is suitable, compare managed providers against MLN's requirements for data location, contractual terms, access controls, abuse protection, deliverability, retention, support, and cost. No provider is selected or endorsed by this plan.

The sending domain must be controlled by MLN and configured with the provider's verified-domain instructions, including applicable SPF, DKIM, and DMARC policy. MLN must name the recipient/queue and own its access and mailbox retention. Do not invent a recipient address.

## Data and abuse controls

- Collect only the approved fields necessary to answer an inquiry; the current UI has Name, Email, Subject, and Message fields.
- Avoid collecting member credentials, sensitive personal information, payment details, or account information. Provide an explicit warning if MLN requires it.
- Publish an MLN-approved privacy notice that identifies purpose, recipient/processor, retention, and contact for privacy requests before activation.
- Keep provider credentials and API keys in server-only deployment secrets; never expose them through `NEXT_PUBLIC_*`, client bundles, source control, or logs.
- Apply server-side length/format limits, escaping/safe rendering, rate limiting, and proportionate spam controls. CAPTCHA or third-party tracking must require separate MLN approval and privacy review.
- Do not log full message bodies or credentials. Define redacted operational logging, access, retention, and incident response with MLN IT.

## Failure behavior and operations

Define explicit responses for invalid requests, rate limits, provider timeouts, provider rejection, and unexpected errors. Return generic user-safe messages while retaining traceable server-side request IDs without exposing provider details or personal data. Establish alert ownership, availability expectations, provider outage instructions, and a tested retry policy before launch. Avoid automatic retries that could send duplicate messages unless the provider supports idempotency.

## Approval gates

- [ ] MLN approves inquiry purpose, fields, recipient/queue, privacy text, and retention.
- [ ] MLN IT approves the provider and account/domain ownership.
- [ ] Security review approves secret handling, abuse controls, request validation, and monitoring.
- [ ] MLN verifies sender-domain records and tests delivery, reply handling, bounces, failure states, and accessibility.
- [ ] Deployment owner approves environment-variable names and Preview/Production scopes.

Until every required gate is complete, keep the current form explicitly identified as a demonstration and do not claim that inquiries are delivered.
