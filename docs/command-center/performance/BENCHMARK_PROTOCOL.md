# MLN BENCHMARK PROTOCOL

Reproducible procedure for measuring MLN public showroom lab performance:

1. **Build Production-Equivalent Preview Export:**
   Run `npm run build:preview` (`out/` static export). Never benchmark against `next dev`.
2. **Idle Single-Instance Execution:**
   Serve `out/` via `node scripts/serve-static.mjs` (`127.0.0.1` loopback with `_headers`, Brotli/Gzip, and HTTP `Range` support). Close all concurrent browser suites, builds, and heavy workstation tasks before benchmarking.
3. **Lighthouse Profiles (`13.8.0` or current lockstep Chrome):**
   - Pass `--chrome-flags=--headless=new --disable-gpu` to isolate Windows headless GPU compositor stalls (`PERF-024-01`) cleanly alongside any comparison run without `--disable-gpu`.
   - Test at least the `9` representative routes (`/`, `/products/`, `/products/electric-current-correctors/`, `/products/cardiovolt-food-supplement/`, `/products/finder/`, `/products/compare/`, `/products/shortlist/`, `/search/`, `/contact/`) across both **mobile** (default Moto G Power 4G + `4x` CPU simulation) and **desktop** (`--preset=desktop`), running `3`–`5` sequential cold-cache passes per route and reporting median, min, max, and spread without discarding outliers silently.
4. **Trace & Interaction Verification:**
   Capture Chromium CDP `4x` CPU traces (`Tracing.start` / `Profiler.start`), `PerformanceObserver` long-task counts, cold/warm wire bytes, and `4x` CPU interaction timings (`HeroVideoDock`, 3D stage presets, search filter, finder select, compare toggle).
5. **Strict Metric Separation:**
   Never report local simulated Lighthouse scores or lab interaction timings as real-user CrUX (`LCP`/`INP`/`CLS`), and never gate CI merges on flaky absolute Lighthouse score thresholds.
