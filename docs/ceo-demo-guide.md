# MLN Website — CEO Demo Guide

**Environment:** Protected Vercel Preview (not production)
**Status:** Read-only demonstration; do not publish or change records during the walkthrough.

## Purpose and executive overview

Sprint 2 provides a public-facing MLN website and a separate staff CMS for managing bulletin and product content. The public site can be reviewed in the protected Preview. An authenticated Super Administrator can inspect the CMS, its media library, staff access, and inquiry workspace. CMS role and content workflows are implemented, but only the Super Administrator account has been exercised in the current Preview session.

The website is a review candidate, not a launch-ready public service. Several pages and records still contain sample or placeholder material. The contact inquiry channel is not active, the member portal is not connected, and production domain, ownership, content, privacy, mail, accessibility, runtime isolation, and release decisions remain open.

## Capabilities

### Implemented

- Public Home, About, Products and product detail, Services, Bulletin Board, Contact, and staff sign-in pages.
- Responsive navigation, light/dark themes, product/bulletin routes, visible draft/review/publish workflow in the CMS, and CMS media management.
- Four staff roles: Content Editor, Moderator, Administrator, Super Administrator. The permission matrix and API-side role gates are tested.
- Inquiry notification retry with attempt fencing and explicit uncertainty/duplicate-delivery warnings. Email delivery is not exactly-once.
- Public content routes configured for 60-second revalidation plus route invalidation after CMS changes.

### Verified for this demo

- Current protected Preview opened in the integrated browser; the user’s sign-in link opened the CMS.
- Current session displays the authenticated Super Administrator CMS, two public products, an empty inquiry queue, existing media, and archived test content.
- Home, About, Products/list and detail, Services, Bulletin, Contact, and Staff sign-in rendered. Theme switching and homepage responsive samples were observed.
- No content edits, publishing, media changes, staff updates, emails, or inquiry submissions occurred during this acceptance pass.

### Not verified / planned

- Live Preview checks for lower roles; no lower-role hosted account exists and role changes are not authorized.
- Independent proof of the deployed runtime database host; MLN previously confirmed the Preview is configured for development Supabase only.
- Production-mode cache freshness and mutation-based invalidation; local production HTTP testing timed out on loopback.
- Lighthouse scores, Web Vitals, formal accessibility conformance, and full screen-reader testing.
- Production content, real inquiry delivery, member login/signup, domain, production ownership, and production release.

## Demonstration walkthrough (10–15 minutes)

1. **Set context.** State that the browser is on the protected Preview and that content/features are not final. Point to the Preview banner. Clarify that this is separate from the production website and the MLN IT member system.
2. **Home and responsive design.** Review the hero, audience cards, product/service links, and video controls. Resize or use browser responsive mode at 390px and desktop width; check header navigation and cards. Avoid claims about product savings or specifications beyond the currently approved copy.
3. **Themes and navigation.** Toggle light/dark and return to the preferred theme. Visit About, Products, Services, Bulletin, and Contact using the header/footer.
4. **Products.** Show the current product listing and an existing detail page. Identify sample/pending copy and explain that official product specifications and claims require approval.
5. **Bulletin and contact.** Show the current empty public bulletin state and Contact form presentation. Explain that the contact flow is not an active channel; do not submit it.
6. **Staff authentication.** Show the staff CMS sign-in route only if necessary. Do not request another sign-in email during this demonstration.
7. **CMS workspace.** In the already-authenticated session, show the Super Administrator badge, the editing guide, media area, existing content states, staff access, and empty inquiry queue. Mention the two archived MLN development test items without modifying them.
8. **Explain approval flow.** Describe Editor → review → Moderator/Administrator publish using the workflow screen and role matrix. Lower-role screens have not been live-tested; do not represent them as observed demonstrations.
9. **Close with decisions.** Use [management approval checklist](./management-approval-checklist.md) to review content ownership, legal/privacy, inquiry operations, official assets, member system, and hosting decisions.

## Demo safety

- Stay on the named protected Preview URL. Do not open production Admin or database consoles.
- Do not click Save draft, Upload, Approve, Publish, Schedule, Archive, Delete, Invite/assign role, Retry, or submit Contact.
- Do not expose network request bodies, cookies, tokens, keys, or recipient data on screen.
- Keep `MLN DEV TEST` archived records and the existing archived media item unchanged.
- Use only claims and contact details approved by MLN. Mark pending text and sample content as placeholders.

## Known limitations

- Preview Supabase association is owner-confirmed but not independently proven from the deployed runtime.
- The CMS has one confirmed live staff user (Super Administrator); the other role levels have code/test coverage only in this pass.
- The public content includes sample/pending copy; official logo, imagery, product detail/specifications, services copy, bulletins, and contact details need review.
- No Lighthouse or formal WCAG report exists. No performance targets or compliance claim should be presented as achieved.
- Inquiry email/retry has not been exercised with a real message. Delivery semantics are at-least-once when outcomes are uncertain.
- Production ISR/cache response behavior has not been observed in a reachable production-mode runtime.
- Member Login/Sign Up remain unconnected to MLN IT’s existing private member system.

## Production launch gate

Production launch is **not ready or authorized**. Complete the company decisions in the approval checklist, verify Preview/runtime environment isolation, approve final copy and policies, complete lower-role and production-mode cache checks, resolve transactional email ownership and monitoring, obtain domain/hosting ownership, finish accessibility/performance validation, and receive explicit production deployment approval.

## December 6 walkthrough update

Use the protected review site. Show the mobile navigation and theme switch, open a product detail, then use an existing staff session to explain draft → review → publication. The Editor can revise a submission, which returns it to draft. Moderator and Administrator publication and archival were demonstrated with synthetic content. Show Contact with submission disabled. For management access, the Vercel owner can open the designated Preview deployment, select **Share**, create a shareable link and distribute it privately. Test in a private browser before the meeting. Keep staff demonstration access separate.

## 10–15 minute CEO walkthrough

1. **3 minutes.** Open the protected main Preview and show Home, About, Products, Services and Bulletin. Point out the review banner and check navigation at a phone width.
2. **4 minutes.** Open the staff workspace in an authorized session. Use recorded QA evidence to explain who can create, revise, review, publish, schedule and archive a bulletin. Keep the live workflow read-only.
3. **2 minutes.** Show Contact with disabled submission controls. Explain that staff sign-in still protects the CMS and share the local performance results as lab measurements.
4. **3–6 minutes.** Record decisions on official content and media rights, contact details, company ownership of infrastructure, staff roles, privacy, backups and launch authority in the management approval checklist.
