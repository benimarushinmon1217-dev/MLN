# MLN Public Website — Visual QA Report

**Branch:** `feature/mls-premium-ui-redesign`  
**Status:** Local QA completed; changes are uncommitted and not pushed or deployed.

## Responsive route checks

The production build was served locally with the reserved QA origin
`https://www.mln.example.test`, configured before the build. Ten current public
page cases were checked at six viewport widths: 320, 375, 640, 896, 1152, and
1440 CSS pixels (60 route/viewport combinations).

The page cases included the homepage, About, product listing and current product
detail, Services, Bulletin listing, all three current bulletin demo details, and
Contact. Every case had one main landmark and one main heading, no horizontal
document overflow, and no broken images. Unknown product slugs returned 404.

Screenshots were reviewed for the homepage, shared internal-page hero, listing
and detail layouts, and Contact at narrow/mobile and tablet/desktop sizes. The
wide 1440px screenshot was clipped by the browser display, so wide-screen layout
geometry was verified using DOM measurements rather than treating that clipped
image as visual evidence. No claim is made that every viewport was manually
inspected by screenshot.

## Interaction checks

- Mobile navigation opens and closes; Escape dismisses it and focus returns to
  the menu trigger.
- Bulletin category selection filters the visible sample entries and updates
  the result count.
- Contact form empty, malformed-email, and valid-input states were checked.
  Valid input only shows the UI-only confirmation; no submission was sent or
  stored.
- Login and Sign Up controls remain disabled without approved MLN IT URLs.
- Browser checks reported no uncaught page errors on the tested flows.

## Metadata and crawler checks

- Canonical and Open Graph URLs on `/about` used the reserved QA origin.
- A demo bulletin detail used `noindex, follow`.
- `/robots.txt` and `/sitemap.xml` returned 200 and used the reserved QA origin.
- Placeholder/demo detail URLs were excluded from the sitemap.

The `.test` origin is for local QA only and must not be used as the production
site URL.

## Verification commands and limitations

- `npm run lint` passed.
- `npm run build` passed with `NEXT_PUBLIC_SITE_URL=https://www.mln.example.test`
  set at build time; the build includes TypeScript validation.
- `git diff --check` passed.
- No formal WCAG conformance audit, Lighthouse score, Core Web Vitals, field
  performance data, email delivery, or production deployment is claimed.
- The official logo and approved company imagery are not yet supplied; labeled
  placeholders remain in use.
