# MLN ARCHITECTURE DECISIONS (ADR SUMMARY)

| ADR | Decision | Rationale | Preserved Invariants |
| --- | --- | --- | --- |
| **ADR-01** | **Static Export Only (`output: "export"`, `trailingSlash: true`)** | Eliminates recurring server, database, and runtime SaaS fees (`PHP 600–2,000/yr` domain-only target). | Zero backend runtime, DB, auth, or SMTP in public `out/`. |
| **ADR-02** | **Loopback-Only Local ATLAS Content Studio (`127.0.0.1`)** | Enables nontechnical staff to manage content, media, drafts, schedules, and backups offline with zero hosting dependency. | Studio never deployed to public web; `.atlas/` excluded from `out/`. |
| **ADR-03** | **Strict Owner-Content & Clean-Checkout Separation** | Pending company copy (`src/content/approved.json`) and 9 pending `public/images/*` must not block CI or leak prematurely. | `optionalOwnerUiFiles` in `scripts/public-files.mjs`; isolated review branches omit pending owner data. |
| **ADR-04** | **Pre-Launch Holding Mode (`403` Hard Lock on Live Adapter)** | Prevents accidental external upload or domain binding while company content and legal sign-off remain pending. | `createCloudflareStaticAssetsAdapter()` fails closed until explicit future authorization. |
| **ADR-05** | **Fail-Closed Media Lifecycle Protection** | Prevents deleting or quarantining `public/media/` assets referenced by approved content, drafts, schedules, or unreadable/encrypted backups. | Unknown/blocked sources halt quarantine; restore recovers exact SHA-256 files. |
| **ADR-06** | **ATLAS 2.0 Development Freeze (`014-C`)** | Stabilizes operator-accepted UI while AEGIS, SENTINEL, POLARIS, and VELOCITY execute assurance work. | Only security, resilience, or verified defect fixes permitted in `studio/`. |
| **ADR-07** | **Deterministic Performance Budgets Without Flaky Lighthouse CI (`025`)** | Enforces bundle, media, runtime-dependency, external-request, MP4 Range, and initial-video-load contracts deterministically via `verify:budgets` / `verify:release`, keeping Lighthouse as an idle local advisory protocol. | Runtime deps strictly `<= 3` (`next`, `react`, `react-dom`); JS gzip `<= 250 KB`, CSS gzip `<= 45 KB`. |
