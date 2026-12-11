# Modern Life Network public website

A static corporate showroom for Modern Life Network Incorporated. Next.js renders the public pages from local source content and exports them to out/. The showroom is designed to run on Cloudflare Pages with static hosting and no application runtime infrastructure.

## Local production preview

Use Node.js 24 and npm. Run from the repository root in PowerShell.

```powershell
npm ci
$env:NEXT_PUBLIC_SITE_URL = 'https://example.invalid'
npm run build
npm start -- --listen tcp://127.0.0.1:4173
```

Open [http://127.0.0.1:4173](http://127.0.0.1:4173). Use the final approved HTTPS origin for a release build. The example origin is reserved for local testing. The origin supplies canonical URLs, sitemap entries, and social metadata. This is the only required build setting.

For the developer server, run npm run dev. For verification run npm run verify:release with the origin set, which runs lint, tests, the production export, TypeScript, and export assertions.

## Public routes

Home, About, Products and product details, Services, Bulletin and bulletin details, and Contact are rendered from src/content. The site uses native scrolling and static links. Theme selection, mobile navigation, and bulletin filtering enhance the static HTML when JavaScript is available.

Update approved records in src/content and keep source artwork in public/. Confirm VoltShield specifications beyond the documented 30 µF, 60 µF, and 120 µF variants with MLN. Confirm official use of sample bulletins, portraits, contact data, and address artwork before launch.

## Hosting and project history

Use the Cloudflare Pages **Next.js (Static HTML Export)** preset, npm run build, and output directory out. Approve the domain, hosting ownership, content, and launch before public deployment. See the [Cloudflare static Next.js guide](https://developers.cloudflare.com/pages/framework-guides/nextjs/deploy-a-static-nextjs-site/).

Older documents and tools that refer to a CMS, database, staff login, Vercel, or inquiry delivery describe historical development. The static showroom keeps all those systems outside its build and runtime.
