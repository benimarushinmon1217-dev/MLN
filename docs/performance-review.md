# MLN Public Website — Performance Review

**Scope:** Source-level review of the current Next.js public website; no production telemetry or synthetic score is claimed.

## Current implementation

| Area | Current state | Follow-up |
|---|---|---|
| Images | Product and bulletin media use `next/image`, responsive `sizes`, and optimization. No approved logo or photo assets are currently present, so the public pages use labeled CSS placeholders. | Recheck dimensions, crops, file size, alt text, and loading priority when approved assets arrive. Restrict any future remote image host to a narrow allowlist. |
| Fonts | The root layout loads Inter and Manrope through `next/font/google`. Next.js self-hosts the generated font assets in the application output; browsers do not fetch fonts directly from Google at page view. The build may need to retrieve font data if it is not already available. | Reassess font subsets/weights and local font policy if MLN supplies licensed brand fonts. |
| Client JavaScript | Client components are limited to mobile navigation, bulletin category filtering, and contact-form validation. Page content and reusable cards remain server-rendered. | Measure bundles if new client-side functionality is introduced. |
| Rendering and routes | Public page data comes from the local typed content adapter. Detail pages are data-driven; robots and sitemap are request-time routes. Sitemap generation requires the approved `NEXT_PUBLIC_SITE_URL`. | After CMS approval, validate caching, revalidation, and failure behavior before production use. |
| CSS and motion | Styling uses the existing global CSS/Tailwind setup with responsive layouts, restrained transitions, and `prefers-reduced-motion` support. | Keep effects optional and verify reduced-motion behavior for future motion additions. |
| Dependencies | Existing Next.js, React, TypeScript, and Tailwind dependencies cover the current UI. | No package was added for this pass. |

## Verification and limits

- `npm run lint` and `npm run build` are the project-level static checks; current results are recorded in [visual-qa-report.md](./visual-qa-report.md).
- Source review confirms that `next/image` remains optimized and that the client-component boundary is limited to the interactions listed above.
- No Lighthouse score, Core Web Vitals, bundle analyzer, image transfer size, or field-performance data is available. The project is not deployed, and no official imagery is present.
- No performance claim or WCAG conformance claim is made from the source review alone.

## Practical next steps

1. Supply approved logo and photographic assets; use realistic dimensions and descriptive alt text.
2. Verify production build output and image optimization with final content.
3. Capture field performance after launch on MLN-owned infrastructure.
4. Revisit client bundle and caching decisions if CMS or other approved integrations are introduced.
