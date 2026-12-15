# ATLAS Production Security Architecture

**Status:** `VERIFIED_LOCALLY` (`tests/atlas-production-bridge.test.mjs`, `tests/atlas-studio.test.mjs`, `tests/atlas-release-readiness.test.mjs`, `scripts/check-static-export.mjs`)

---

## 1. Workstation Network & Authentication Model

- **Localhost-Only Binding:** Studio binds exclusively to IPv4 loopback (`127.0.0.1`), never `0.0.0.0`, with zero public network tunnels or hosted admin APIs.
- **One-Time Boot Grant + Strict Session Cookie:** Boot launcher requires one-time `?grant=` exchange (`303` redirect) issuing an `HttpOnly; SameSite=Strict` session cookie.
- **Host & Origin CSRF Enforcement:** Requests with foreign `Host` headers receive `403`. Every `POST` mutation (including `/api/production-bridge/*`) requires an exact match between `request.headers.origin` and bound server origin (`403` otherwise) and runs inside the single-flight `mutate()` lock.
- **CSP & Framing Defense:** Responses enforce `default-src 'none'; script-src 'self'; frame-ancestors 'none'; X-Frame-Options: DENY; X-Robots-Tag: noindex, nofollow, noarchive`.

---

## 2. Scoped Credential Architecture & Redaction

- **Zero Persistent Credential Storage:** Cloudflare tokens (`ATLAS_CF_API_TOKEN`, `CLOUDFLARE_API_TOKEN`, `ATLAS_CF_READ_TOKEN`) are read exclusively from process environment variables at runtime when live deployment is authorized.
- **Explicit Prohibitions Enforced:** Tokens never enter Git-tracked files, public `out/` exports, `localStorage` / `sessionStorage`, client JS, `.atlas/production/state.json`, candidate manifests, screenshots, or encrypted `.atlas` backup archives.
- **Least-Privilege Recommendation (Mission 015/016):** Use a single-account, single-Worker/Pages-scoped API token (`Workers Scripts: Edit` or `Cloudflare Pages: Edit`) rather than a Global API Key or account-wide administrator token.
- **Log Sanitization (`studio/core.mjs` `cleanLog`):** Strips URL credentials, `Bearer` headers, `token=`/`secret=` pairs, GitHub tokens, Supabase tokens, Cloudflare `cfut_` / `v1.0-` tokens, and live env secret values before returning logs or UI messages.

---

## 3. Command Execution, Tampering & Fail-Closed Guards

- **No Shell Interpolation:** All child invocations (`git`, `npm`, planned `wrangler deploy --assets <dir> --name <project>`) execute via `spawn(..., { shell: false })` structured argument arrays (`studio/core.mjs`, `studio/deployment-adapters.mjs`).
- **Fail-Closed Pre-Launch Block (`403`):** `createCloudflareStaticAssetsAdapter()` blocks real network deployment, remote verification, and rollback (`atlas-production-bridge.test.mjs` verified `403` without an injected test double).
- **Tampering & Staleness Protection:** `verifyCandidate()` checks every exported file against recorded SHA-256 digests (`manifest.files`) and rejects deployment (`409`) on byte modification, extra/missing files, or stale `approved.json`.
- **Operation Locks & Atomic Persistence:** `saveJson()` writes temporary `0600` files before atomic rename; `operation.lock` prevents duplicate simultaneous publication runs (`409`).
- **Residual Operator Responsibilities:** Keep workstation OS user login password-protected, use full-disk BitLocker/FileVault encryption on company hardware, and store API/backup passphrases exclusively inside MLN's company password manager.
