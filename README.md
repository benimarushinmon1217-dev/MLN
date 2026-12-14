# Modern Life Network public website

A static corporate showroom for Modern Life Network Incorporated. Next.js renders the public pages from local source content and exports them to out/. The showroom is designed to run on Cloudflare Pages with static hosting and no application runtime infrastructure.

## Local production preview

Use the Node.js version in `.node-version` and npm. Run from the repository root in PowerShell.

```powershell
npm ci
npm run build:preview
npm run start:headers -- 4173
```

Open [http://127.0.0.1:4173](http://127.0.0.1:4173). The preview serves `out/` and applies the static security headers locally. It emits no canonical origin or sitemap entries and asks search engines to skip indexing. Use `npm start -- --listen tcp://127.0.0.1:4173` for a plain static server.

Run `npm run dev` for source development. Run `npm run verify:release -- --preview` for lint, unit and Studio tests, a preview export, TypeScript, file inspection, and static HTTP checks. Run `npm run verify:browser` with Google Chrome installed to check rendered layouts, interactions, and accessibility. Set `MLN_BROWSER_CHANNEL=msedge` to use Edge Chromium.

Release builds use `npm run build:release`. Set `NEXT_PUBLIC_SITE_URL` in the build environment to the approved HTTPS .com origin with no path or port. Run `npm run inspect:export -- --release` to recheck that export with the same configured origin.

## Public routes

Home, About, Products and product details, Services, Bulletin and bulletin details, and Contact are rendered from src/content. The site uses native scrolling and static links. Theme selection, mobile navigation, and bulletin filtering enhance the static HTML when JavaScript is available.

Approved content lives in `src/content/approved.json` and is validated by the shared content schema. SILVA tools use the same records for search, product discovery, galleries, and downloads. The export includes referenced approved media and explicitly registered site assets. Keep masters and drafts in their original local storage. Confirm VoltShield specifications beyond the documented 30 µF, 60 µF, and 120 µF variants with MLN. Obtain an owner decision on contact details, office imagery, portraits, registration material, and any candidate promotions before publication.

## Hosting and project history

The Cloudflare Pages preset is **Next.js (Static HTML Export)**, the build command is `npm run build:release`, and the output directory is `out`. The project targets PHP 0 additional recurring hosting costs under current plan allowances. Domain registration, renewal, and professional labor are separate costs. Confirm the domain, hosting ownership, content, and public launch with MLN first. [FOUNDATION release runbook](docs/foundation/RELEASE.md) · [Cloudflare static Next.js guide](https://developers.cloudflare.com/pages/framework-guides/nextjs/deploy-a-static-nextjs-site/)

Older documents and tools that refer to a CMS, database, staff login, Vercel, or inquiry delivery describe historical development. The static showroom keeps all those systems outside its build and runtime.

## Private Content Studio

Install Git and Node.js 24, then run `npm ci`, `npm run studio:setup`, and `npm run studio`. After setup, Windows operators can double-click `Launch Content Studio.cmd`. The Studio creates a private loopback session for drafting, previewing, and reviewing approved changes. See the [Content Studio operator guide](docs/atlas/README.md).
