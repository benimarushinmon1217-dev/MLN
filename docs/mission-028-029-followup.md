# Assurance follow-up

Missions 028–029 remain blocked for live acceptance. Mission 030 remains on standby. This follow-up prepares local changes for [issue #48](https://github.com/benimarushinmon1217-dev/MLN/issues/48) and [PR #49](https://github.com/benimarushinmon1217-dev/MLN/pull/49).

## Sample-free staging candidate

Run `npm run build:staging` in a clean, authorized checkout. This creates a noindex static preview with review samples disabled. The export check rejects demo bulletin slugs and titles in paths and text payloads. It leaves source content unchanged. Shared assets used by approved pages remain available. `npm run build:preview` still supports local review samples.

The command writes `out/` locally and performs no upload. Review the generated artifact and obtain owner authorization before any staging deployment. Preserve the current deployment and rollback references.

Staging also requires the content file and every exported source asset to match Git HEAD. Dirty operator content and untracked owner assets remain available for local preview. Prepare staging in a clean engineering checkout and obtain company approval separately. A failed build may leave an older `out/` in place, so use only a successful build.

The three review entries concern the VoltShield product line, the SEC certificate and the corporate office. Their detail routes and text are excluded from the staging export. The VoltShield bulletin image and certificate image are excluded as well. The office image remains because the homepage and fixed asset inventory use it. Owner content stays intact.

## Free-plan video hosting decision

The hosted Range Function path was tested on the Workers Free plan and removed from staging packaging. Its observed MP4 206 request reported 106 ms of CPU time, above the plan's 10 ms per-request limit. The standard staging export and signed Studio candidate now reject `_worker.js`, `_routes.json`, and `functions/` artifacts.

Video playback uses the committed static HLS CMAF playlists and segments. MP4 files remain static fallback assets for browsers where HLS cannot run; static Pages may return the full file with HTTP 200 for Range requests, so seeking on that fallback can download more data. Normal HLS playback and seeking were verified in the authenticated preview. HLS paths do not invoke a Pages Function.

The former Range Function prototype, route, package builder, and hosted 206/416 verifier have been removed from the release path. Do not reintroduce a Function unless a new implementation stays within the Free CPU limit and is verified against the hosted runtime. R2 remains inactive and is not part of this fallback decision.

## References

- [Cloudflare Pages serving behavior](https://developers.cloudflare.com/pages/configuration/serving-pages/)
- [Pages Functions API](https://developers.cloudflare.com/pages/functions/api-reference/)
- [Pages Functions invocation routes](https://developers.cloudflare.com/pages/functions/routing/)
- [Pages Functions pricing](https://developers.cloudflare.com/pages/functions/pricing/)
