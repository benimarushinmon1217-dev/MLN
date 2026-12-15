# MLN PERFORMANCE BUDGETS & REGRESSION PROTECTION

## 1. Deterministic CI Hard Gates (`npm run verify:budgets` & Release Checks)

Implemented in `scripts/check-performance-budgets.mjs` (invoked by `npm run verify:release -- --preview`), `scripts/smoke-release.mjs`, `scripts/verify-hero-video.mjs`, and `scripts/verify-browser.mjs`:

| Budget / Contract | Hard Ceiling / Rule | Baseline (`024–025`) |
| --- | --- | --- |
| Runtime Dependencies (`package.json` `dependencies`) | Strict allowlist `["next", "react", "react-dom"]` (`<= 3`) | `3` packages (`next`, `react`, `react-dom`) |
| Gzipped Public JavaScript (`out/_next/static/**/*.js`) | `<= 250,000` bytes | `226,105` bytes |
| Gzipped Public CSS (`out/_next/static/**/*.css`) | `<= 45,000` bytes | `39,248` bytes |
| Public Images + Social Cards (`out/images/`, `out/social/`) | `<= 4,194,304` bytes (`4 MiB`) | `3,193,320` bytes + social PNGs |
| Public Videos (`out/videos/*.mp4`) | `<= 30,000,000` bytes total | `26,938,865` bytes (`3` files) |
| Single Asset Cap (Cloudflare Pages compatibility) | `<= 26,214,400` bytes (`25 MiB`) | `12,375,086` bytes (`mln-video-01-web.mp4`) |
| Initial `.mp4` Requests on `/` Load | Strictly `0` before modal interaction | `0` requests (`verify:hero-video`) |
| External Third-Party Network Requests | Strictly `0` during public navigation | `0` requests (`verify:browser`) |
| Directory-Index HTML Compression | `br` or `gzip` on `/` and non-root `/route/` paths | `br` (`smoke-release.mjs`) |
| Public MP4 HTTP `Range` Contract | `206 Partial Content`, `Accept-Ranges: bytes`, `video/mp4`, `416` overflow | Verified across all `3` `.mp4` files |

## 2. Advisory Laboratory & Future Production Categories
- **Advisory Lab Targets (`BENCHMARK_PROTOCOL.md`):** Mobile Lighthouse Perf `>= 90`, `LCP <= 2.5s`, `TBT <= 200ms`, `CLS <= 0.1` — run manually on idle workstations rather than flaky CI runners.
- **Manual Hardware Matrix (`025`):** Physical Android Chrome, macOS Safari, iOS Safari, and live Cloudflare staging edge HTTP `Range` (`RSK-03`/`TD-05`).
- **Post-Launch Field Monitoring:** Future optional RUM/CrUX review only if separately authorized (no paid monitoring subscriptions).
