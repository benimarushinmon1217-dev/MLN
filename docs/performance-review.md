# MLN Public Website — Performance Review

**Scope:** Source/build review and low-risk fixes; no redesign or additional tooling.

## Findings and changes

| Area | Finding | Action |
|---|---|---|
| Images | Product and bulletin cards used `next/image` but explicitly set `unoptimized`. The responsive `sizes` hinted at full viewport width on layouts that use two/three columns. | Removed `unoptimized` and set `sizes` to reflect the existing responsive card breakpoints. |
| Image inventory | No `public/` directory, logo, or approved photos were supplied; current records use labeled placeholders and `image: null`. | No speculative or stock media added. Image payload and visual quality could not be measured. |
| Fonts | The site uses the system Arial/Helvetica stack; it does not fetch remote fonts or package font files. | No changes needed. |
| Client JavaScript | Client components are limited to the expandable mobile menu, bulletin category filter, and contact form validation. | Kept these as client components because they provide actual interactions; page, card, and content sections remain server-rendered. |
| Rendering | Local content source is async and pages build/prerender successfully; detail routes use generated parameters. | Preserved static generation for content pages and detail entries. Sitemap/robots endpoints are request-time routes because the final site origin is environment configured. |
| Motion | Existing interaction effects use small CSS transitions and honor `prefers-reduced-motion`. | No animation or motion dependency added. |
| Dependencies | Existing Next.js/React/Tailwind dependencies are sufficient. | No packages added or removed. |

## Verification

- `npm run lint` — passed.
- `npm run build` — passed. Next.js output shows static pages and sample detail routes, with only `/robots.txt` and `/sitemap.xml` request-time rendered.
- Source review confirmed optimized Next Image components, system fonts, and the limited client component boundary.
- No image payload, LCP/CLS/INP, Lighthouse, or JavaScript bundle analysis was measured. No official image is available, and no performance analyzer was installed because the task did not show a need for additional tooling.

## Remaining opportunities

- Add approved, correctly sized source media and evaluate optimized output once image assets are supplied.
- Configure and narrowly allowlist any approved remote CMS image host.
- Capture real field performance after deployment to MLN-owned infrastructure.
- Revisit client bundle measurement if future interactions materially increase client-side code.
