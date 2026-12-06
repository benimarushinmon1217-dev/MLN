# Sprint 3 Performance Audit

**Date:** 2026-12-06 (Asia/Manila)
**Build:** local optimized Next.js production build, Node `v24.15.0`, Next.js `16.4.6`
**Overall:** PARTIAL — route/cache smoke evidence only; no Lighthouse or field metrics.

## Build and route evidence

The production build passed with a process-only `NEXT_PUBLIC_SITE_URL=https://www.mln.example.test`. The build reported the home, bulletin listing, product listing, and generated public details with **1 minute** revalidation.

The local production server ran on IPv4 loopback port 3111. Read-only GETs returned 200 for the ten representative public/admin pages and 404 for a nonexistent page. Repeated local request elapsed times (single machine; not a controlled benchmark) were:

| Route | First observed GET | Warm GETs |
|---|---:|---:|
| `/` | 204 ms | 12 ms, 8 ms |
| `/products` | 16 ms | 7 ms, 6 ms |
| `/bulletin` | 13 ms | 5 ms, 6 ms |
| `/products/electric-current-correctors` | 16 ms | 5 ms, 12 ms |

These measurements include local PowerShell HTTP overhead and are not LCP, FCP, or user-perceived latency. They must not be compared to Lighthouse or real-user results.

## ISR/cache observation

The home response exposed `Cache-Control: s-maxage=60, stale-while-revalidate=31535940`. After the cached response had passed its one-minute freshness window, a GET returned `x-nextjs-cache: STALE`; subsequent requests returned `HIT`. This is a local production-mode stale-while-revalidate observation. No content was mutated, so mutation-driven invalidation and scheduled publish/unpublish freshness remain unverified.

## Unavailable metrics

Lighthouse CLI and a usable local Chrome/Playwright driver were not present. No standardized Performance, Accessibility, Best Practices, or SEO scores; LCP, CLS, TBT, FCP, Speed Index, INP, transfer-size profile, or field data were obtained. Do not infer these from response times.

## Follow-up

Run Lighthouse on a protected, representative Preview using an approved browser; record tool version, throttling profile, route, date, and full metrics. Review image/video transfer sizes and client bundle composition before making optimization changes. Production performance and real-user metrics require an approved owned production environment and monitoring setup.
