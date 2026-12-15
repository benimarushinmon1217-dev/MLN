# MLN Public Typography & Capitalization Standard

All public-facing routes and shared components follow these capitalization conventions:

| Surface / Element | Required Convention | Enforcement |
| :--- | :--- | :--- |
| Page titles (`<h1>` and `<title>` metadata) | **Title Case** | `toTitleCase()` in `src/lib/typography.ts` + route metadata |
| Section headings (`<h2>`) | **Title Case** | `SectionHeading` + `toTitleCase()` |
| Subsection & card headings (`<h3>`, `<h4>`) | **Title Case** | `toTitleCase()` in page/card components |
| Navigation & product-tool tab labels | **Title Case** | `ProductToolsNav`, `SiteHeader`, `SiteFooter` |
| Primary action labels (`ButtonLink`, tool buttons) | **Title Case** | Explicit Title Case labels + `toTitleCase()` for content-driven CTAs |
| Decorative eyebrows | **Uppercase** | CSS `text-transform: uppercase` |
| Paragraphs, descriptions, notices, validation errors | **Sentence case** | Preserved as authored |

### Safeguards
- **No indiscriminate CSS `text-transform: capitalize`:** CSS `capitalize` corrupts minor words (`And`, `Of`, `To`), acronyms (`Mln`, `Sec`), and measurement units (`Μf`).
- **Non-destructive on ATLAS content:** `toTitleCase()` formats content-driven headings at render time without overwriting protected `src/content/approved.json` or `.atlas/draft.json` data.
- **Preserved tokens:** Acronyms (`MLN`, `SEC`, `PDF`, `URL`, `USB`), units (`µF`, `Hz`, `V`, `PHP`), and brand/product names (`VoltShield`, `CardioVolt`, `SilverVolt`, `GoldVolt`, `DiamondVolt`) are preserved verbatim.
