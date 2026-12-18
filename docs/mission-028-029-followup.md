# Assurance follow-up

Missions 028–029 remain blocked for live acceptance. Mission 030 remains on standby. This follow-up prepares local changes for [issue #48](https://github.com/benimarushinmon1217-dev/MLN/issues/48) and [PR #49](https://github.com/benimarushinmon1217-dev/MLN/pull/49).

## Sample-free staging candidate

Run `npm run build:staging` in a clean, authorized checkout. This creates a noindex static preview with review samples disabled. The export check rejects demo bulletin slugs and titles in paths and text payloads. It leaves source content unchanged. Shared assets used by approved pages remain available. `npm run build:preview` still supports local review samples.

The command writes `out/` locally and performs no upload. Review the generated artifact and obtain owner authorization before any staging deployment. Preserve the current deployment and rollback references.

Staging also requires the content file and every exported source asset to match Git HEAD. Dirty operator content and untracked owner assets remain available for local preview. Prepare staging in a clean engineering checkout and obtain company approval separately. A failed build may leave an older `out/` in place, so use only a successful build.

The three review entries concern the VoltShield product line, the SEC certificate and the corporate office. Their detail routes and text are excluded from the staging export. The VoltShield bulletin image and certificate image are excluded as well. The office image remains because the homepage and fixed asset inventory use it. Owner content stays intact.

## Video range acceptance

Cloudflare documents that Pages returns HTTP 200 for range requests. The current public staging response matched that behavior. Run `npm run verify:staging-range -- https://<authorized-staging-host>/videos/<file>.mp4` to check the required 206 and 416 responses. The command does not follow authentication redirects. A failure on the current static Pages deployment is expected.

An optional Pages Function is prepared in `hosting/pages-range/`. It handles single byte ranges for `/videos/*.mp4` using the Pages asset binding, streams the selected bytes, supports validators and returns 416 for unsatisfiable ranges. Unsupported range syntax falls back to the full response. It is excluded from the normal static build.

To evaluate it, assemble a separate disposable candidate with `functions/` and `range.mjs` from `hosting/pages-range/` at the candidate root, the verified static export in a `site/` directory, and `_routes.json` inside `site/`. The route rule limits Function invocation to MP4 paths. The standard export and deployment configuration remain unchanged.

Function requests count against Workers usage quotas and may incur costs. Each range reads from the full static asset stream. Cloudflare runtime behavior, access enforcement, resource usage and browser seeking require owner-authorized staging verification. Local tests use a synthetic asset binding. No hosted Function or deployment has been tested or enabled.

## References

- [Cloudflare Pages serving behavior](https://developers.cloudflare.com/pages/configuration/serving-pages/)
- [Pages Functions API](https://developers.cloudflare.com/pages/functions/api-reference/)
- [Pages Functions invocation routes](https://developers.cloudflare.com/pages/functions/routing/)
- [Pages Functions pricing](https://developers.cloudflare.com/pages/functions/pricing/)
