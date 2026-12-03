# Contact inquiries — Supabase and email

**Status:** Server-side intake, validation, Supabase persistence, rate limiting, consent capture, private RLS policy, idempotency, and SMTP delivery code are implemented. The UI/API stay inactive without MLN project and privacy/email configuration. Production delivery is not verified.

## Data collected

Name, email, contact number, category, message, approved notice version and consent time, submission/request identifiers, HMAC of the request IP, email notification state, and expiry timestamp. The raw IP is not stored. Inquiry content does not belong in the CMS content tables. Inquiries cannot be read by public or authenticated browser roles; only the server’s Supabase secret key can access them. A daily Supabase Cron job removes expired inquiry and rate-limit rows using the configured retention period.

## Activation requirements

MLN must create and own the Supabase project, configure its URL and secret in the server environment, and approve all of the following:

- Inquiry purpose and designated company notification inbox.
- MLN-controlled verified sender address, email delivery provider/account, SMTP settings, SPF/DKIM/DMARC as applicable, mailbox access and retention.
- Exact privacy notice wording/version, privacy contact address, retention days, and approval by MLN’s privacy/legal owner.
- Public production website origin and its deployment environment.

These values are intentionally blank/disabled in `.env.example`. The page only shows the privacy text MLN approves. Until all required values are valid and `MLN_INQUIRY_PRIVACY_NOTICE_APPROVED=true`, the fields cannot submit and the UI instructs visitors not to enter personal information.

## Abuse and delivery controls

The endpoint requires same-origin JSON, validates each field server-side, caps the body, checks an offscreen honeypot, requires a valid single IP address from the hosting edge’s `x-real-ip` header, and applies five submissions per 15-minute window using an HMAC-derived IP key. It does not trust a client-supplied forwarded-for chain. Configure the hosting edge to overwrite/provide `x-real-ip`; on Vercel the platform documents this as its client-IP header. [Vercel request headers](https://vercel.com/docs/headers/request-headers).

SMTP runs server-side with TLS 1.2 minimum. User email is `Reply-To`, never sender identity. Message text is HTML-escaped in the notification. The inquiry is stored before email delivery. SMTP failure reports an error to the visitor and preserves the same request UUID for a retry; accepted SMTP submission is not a guarantee of inbox delivery. There is no background email worker, delivery monitoring, or separate inquiry dashboard yet. Assign an MLN mailbox/operator to monitor and retry failures before launch.

## Testing and blocker

Pure server-validation and endpoint tests cover invalid input, missing consent, origin enforcement, honeypot, rate limiting, no-store responses, and inactive-service behavior. Hosted RLS, cron retention, delivery, company mailbox access, notice adequacy, and provider failure behavior must be verified in MLN’s non-production project before the form is activated. The local Supabase stack could not be started because Docker is unavailable.
