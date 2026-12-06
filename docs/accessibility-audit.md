# Sprint 3 Accessibility Audit

**Date:** 2026-12-06 (Asia/Manila)
**Environment:** local production build from `codex/sprint-3-ceo-review`
**Overall:** PARTIAL — limited route/markup checks; no formal WCAG conformance claim.

## Evidence collected

- Local production GETs returned 200 for `/`, `/about`, `/products`, both generated product details, `/services`, `/bulletin`, `/contact`, `/admin`, and `/admin/login`; the not-found route returned 404.
- Each route had a document title and one sampled H1. The HTML scan found zero `<img>` elements missing an `alt` attribute across those routes. This scan does not judge alt-text quality.
- On the contact page with inquiry service inactive, the notice appeared and all five inputs, the select, textarea, consent control, and submit button were disabled in server-rendered HTML. The controls now use a shared readiness predicate; regression tests cover the readiness states.
- Existing Sprint 2 browser records observed a skip link, a main landmark, one H1 on sampled pages, named visible controls, and light/dark theme operation. These are historical evidence from the prior Preview/checkpoint, not a full Sprint 3 browser audit.
- Local CSS/source includes visible-focus selectors and reduced-motion handling; no full keyboard-only pass or assistive-technology test was performed this run.

## Tooling and limitations

`axe-core` is present transitively in `node_modules`, but no browser automation driver or Lighthouse CLI is installed. The available HTTP route checks cannot execute axe in a browser, inspect computed contrast, or measure keyboard focus. No automated WCAG 2.2 AA score was produced.

## Required manual follow-up

- Test keyboard order, skip-link focus, menu open/close and Escape behavior, dialog focus return, and all form errors/status announcements.
- Measure text and control contrast in both themes, including hover/focus/disabled states.
- Review heading order, alt-text usefulness, touch-target size, 200% zoom and 320px reflow with a real browser.
- Test representative public and authenticated CMS pages with a screen reader and an automated axe scan.
- Confirm reduced-motion behavior for every animated element and review video controls/captions.

Do not claim WCAG 2.2 AA compliance until the remaining manual and automated checks are complete and documented.

## December 6 browser results

Headless Chrome on the local production build checked Home, About, Products, Services, Bulletin, Contact, staff login and the electric-current-correctors detail. At 320, 375, 390, 768, 1024, 1440 and 1920 px in light and dark themes, all 112 combinations fit the viewport horizontally. Axe ran at 1920 px in both themes with WCAG 2 A/AA, 2.1 AA and 2.2 AA tags and reported zero violations across 16 scans. Reduced motion was enabled during the sweep. At 375 px on Contact, first Tab focused “Skip to content” with a solid outline, Enter targeted `#main-content`, document language was English, and all eight form controls were disabled. Authenticated CMS axe, screen-reader and other-engine results remain open.

The authenticated hosted Editor workspace switched between light and dark with zero horizontal overflow at the observed 841 px. The browser viewport override did not change the measured width, so the seven-width sweep applies only to the local routes.
