# MLN static release runbook

## Local verification

Use the Node version in `.node-version`. Start with a clean local copy of the selected integrated commit. Keep its repository root separate from the private Studio state and inherited dotenv files. From PowerShell, run these commands.

```powershell
npm ci
npm run verify:release -- --preview
npm run verify:browser
npm run start:headers -- 4173
```

Open [http://127.0.0.1:4173](http://127.0.0.1:4173). The header-enabled server reads the generated Pages rules for local HTTP and browser testing. Its routing and headers approximate Pages behavior. Use the actual provider and custom domain for hosted acceptance.

Ordinary preview builds exclude sample content. For an authorized local sample review, set `MLN_REVIEW_SAMPLES=1` before `npm run build:preview`, then remove the variable. Atlas private previews are operated through Studio. Both preview types request no indexing and have no canonical or advertised sitemap. A private preview must stay local. The public export contains only approved resources and media plus fixed UI assets.

The release's only required public configuration is the approved HTTPS .com origin. Set it in the shell or build provider, then run `npm run verify:release` and `npm run inspect:export -- --release`. The explicit hosting build entry point, `npm run build:release`, rejects missing, local, preview-provider, and reserved example origins. The configured origin must match the company's authorized hostname and use HTTPS without a port, path, query, or fragment. The application can validate its shape. Domain ownership and TLS require separate confirmation.

## Company and release approvals

- Record the authorized repository revision, target branch, reviewer, registered domain, canonical hostname, and Cloudflare account owner.
- Obtain written approval for the public name, contact and address data, products and technical claims, corporate copy, services, marketing prices, supplement statements, portraits, certificate and office imagery, rights for media, and video accessibility assets. Publish a translation, selection recommendation, announcement, or download only after review of that item.
- Confirm the owner intends a public launch and has authorized the Git push and Pages deployment. Set the approved production branch only after these decisions.
- Keep the source files for drafts, videos, and registration documents in private operational storage. The checked-in samples are for authorized local review. Review `out/` directly before upload. Cloudflare will serve files independently of navigation visibility.

## Cloudflare Pages setup after authorization

1. Sign in to the company-owned Cloudflare account. Under **Workers & Pages**, create a **Pages** project using **Connect to Git**. Grant the integration access to the MLN repository only. Select the approved production branch. Keep automatic Preview builds off until the owner has authorized them. [Git integration](https://developers.cloudflare.com/pages/configuration/git-integration/) · [Branch build controls](https://developers.cloudflare.com/pages/configuration/branch-build-controls/)
2. Select **Next.js (Static HTML Export)**. Set the build command to `npm run build:release`, the build output directory to `out`, and the root directory to the repository root. Use the v3 build image. The pinned `.node-version` configures Node.js 24.15.0. If the project has an existing `NODE_VERSION` override, set it to that same version. Use npm dependency installation from the committed lockfile. [Static Next.js on Pages](https://developers.cloudflare.com/pages/framework-guides/nextjs/deploy-a-static-nextjs-site/) · [Build image](https://developers.cloudflare.com/pages/configuration/build-image/)
3. In the Pages production environment, set `NEXT_PUBLIC_SITE_URL` to the approved canonical origin. Use the preview build command and no production origin for any separately authorized public QA project. A default `pages.dev` preview and local fixture are unsuitable for submission to search engines. [Pages previews](https://developers.cloudflare.com/pages/configuration/preview-deployments/)
4. Start the approved initial build. Match the provider's revision to the intended commit. Check that files were published from `out`, the build completed within the limit, and the Pages dashboard lists a static deployment with no Functions configuration. Keep `_headers` and `404.html` at the export root. [Serving behavior](https://developers.cloudflare.com/pages/configuration/serving-pages/) · [Pages response headers](https://developers.cloudflare.com/pages/configuration/headers/)
5. Under the Pages project **Custom domains**, register the canonical host before editing its DNS record. An apex hostname requires its zone on Cloudflare with the approved nameservers. For an externally managed subdomain, use the precise CNAME destination shown for the active Pages project. Preserve existing mail and other unrelated DNS records. Wait for domain activation and certificate issuance. [Pages custom domains](https://developers.cloudflare.com/pages/configuration/custom-domains/)
6. Configure a permanent redirect to the canonical HTTPS origin from the alternate apex or www host. Use a hostname-conditioned Cloudflare redirect, preserving the original path and query. Ensure the alternate hostname has an active TLS certificate. Redirect the stable project `pages.dev` hostname to the approved production hostname with a Bulk Redirect if it remains public. Use a Source URL matching the exact project host, a Target URL at the new HTTPS origin, subpath matching, path suffix preservation, and query preservation. Configure redirects only on the alternate hosts to avoid loops. Confirm HTTP-to-HTTPS enforcement. [Pages redirects](https://developers.cloudflare.com/pages/configuration/redirects/) · [Redirect pages.dev to a custom domain](https://developers.cloudflare.com/pages/how-to/redirect-to-custom-domain/)

The Pages Free limits documented in December 2026 are 500 builds per month, one concurrent build, 20 minutes per build, 20,000 files per site, and 25 MiB per file. The project targets PHP 0 additional recurring production infrastructure under those terms. Domain renewal, developer and maintenance labor, and local backup capacity are separate. Recheck the published terms at deployment and renewal. [Cloudflare Pages limits](https://developers.cloudflare.com/pages/platform/limits/)

## Hosted acceptance

- From a clean browser session, check HTTPS, the TLS certificate, both alternate-host redirects, directory paths, direct product and resource URLs, and an unknown URL returning HTTP 404. Verify the revision and that the deployment remains available when the developer workstation is disconnected.
- Check real `Content-Security-Policy`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, and `X-Frame-Options` response headers on the canonical host. The document-level policy carries hashes for static inline scripts. Exercise theme and motion controls, valid Next navigation, search, comparison, finder, shortlist, the gallery, and video range playback. Check an approved download and any approved external destinations.
- Fetch `/robots.txt`, `/sitemap.xml`, `/feed.xml` and public HTML. Canonicals, sitemap locations, social images, and structured data must use the approved HTTPS origin. Check that public pages intended for search have no unexpected noindex directive and that samples, errors, search results and shortlists stay outside the sitemap. Check that admin, API, Studio, dotenv and private data paths return 404.
- Have an authorized owner verify the domain property in Google Search Console using the DNS TXT method and submit `https://<canonical-host>/sitemap.xml`. Inspect the home, Products, a detail page and a current bulletin, if available. Run Google's live URL and structured data checks and use the indexing and sitemap reports over time. [Google inspection and debugging](https://developers.google.com/search/help/debug) · [Google crawl requests](https://developers.google.com/search/docs/crawling-indexing/ask-google-to-recrawl)
- Have an authorized owner add and verify the site in Bing Webmaster Tools or import its verified Search Console property. Submit the canonical sitemap and use Bing URL Inspection. Record public publication, crawls, confirmed index inclusion, and search visibility as separate evidence. [Verify in Bing](https://www.bing.com/webmasters/help/add-and-verify-site-12184f8b) · [Bing sitemap submissions](https://www.bing.com/webmasters/help/sitemaps-3b5cf6ed)
- If any gate fails, use the prior authorized Pages deployment or a corrective commit from the verified release branch. After rollback, recheck origin, headers, sitemap and changed content. The local Studio restore workflow produces a new candidate for owner review.
