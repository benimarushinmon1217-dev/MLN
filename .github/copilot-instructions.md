# Modern Life Network Incorporated public website

## Project identity

- This repository contains the public-facing website for Modern Life Network Incorporated (MLN).
- The official tagline is “We make LIFE easier”.
- Treat the official MLN logo asset as the only logo source. Never approximate, redraw, or replace it with text, initials, or CSS. If the asset is unavailable, use a clearly identified placeholder.

## Project boundaries

- Build and maintain the public website UI, responsive experience, public content architecture, and deployment.
- MLN IT owns the existing member system, accounts, authentication, password management, member database, backend, dashboard, private information, APIs, SSO, security, and infrastructure.
- Do not recreate or replace the member system, create member data stores, or implement member authentication.
- Member Login and Sign Up may be public UI entry points. Do not invent destinations; make them configurable and leave them clearly unavailable until MLN IT supplies approved integration details.
- A public-content CMS is separate from the member system. Its provider, architecture, and database requirements are undecided. Do not implement CMS or database functionality until the architecture is finalized and explicitly requested.

## Technology and implementation

- Preserve the existing Next.js App Router, TypeScript, Tailwind CSS, npm, GitHub, and Vercel-compatible setup unless a concrete implementation issue requires a change.
- Inspect relevant existing files and local Next.js documentation before making changes.
- Keep components focused, reusable, accessible, and responsive. Prefer semantic HTML, keyboard support, visible focus states, and appropriate color contrast.
- Keep public content separate from presentation components where practical.
- Reuse installed dependencies. Add packages only when needed.
- Do not modify unrelated files or replace the project with a new template.
- Never commit credentials, secrets, or private member information. Use environment variables for approved configuration.

## Content and visual direction

- Use corporate blue, silver/gray accents, and white or light neutral backgrounds in a professional, modern, clean, trustworthy corporate style.
- Avoid excessive gradients, animation, decoration, shadows, and overly rounded styling.
- Do not invent company history, mission, vision, products, services, specifications, prices, certifications, warranties, achievements, testimonials, statistics, addresses, contact details, legal policies, or performance claims.
- Clearly mark demo and placeholder content. Replace it only with information approved by MLN.

## Working and reporting

- Implement only the scope requested by the user. Proceed through multiple tasks autonomously only when explicitly requested.
- Validate changes with the narrowest appropriate lint, type, build, and/or runtime checks.
- Report files created and modified, functionality implemented, dependencies added, placeholder content, verification performed, and remaining decisions or issues.
