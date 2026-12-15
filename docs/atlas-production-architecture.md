# ATLAS Production Architecture (Local-First Static Bridge)

**Status:** `VERIFIED_LOCALLY` (External Cloudflare deployment `DEFERRED_BY_AUTHORIZATION` to future separately authorized staging/launch missions per [MASTER_ROADMAP.md](file:///D:/Ramoel/PORTFOLIO/MLN/docs/command-center/MASTER_ROADMAP.md))
**Modules:** `studio/production-bridge.mjs`, `studio/deployment-adapters.mjs`, `studio/publishing.mjs`, `studio/server.mjs`

---

## 1. Design Goal & Separation of Concerns

Modern Life Network separates authoring from public hosting completely:

```text
COMPANY WORKSTATION (Offline / Pre-Launch Capable)
  ATLAS Content Studio (127.0.0.1 loopback HTTP + cookie auth + Origin CSRF)
    -> .atlas/draft.json & checkpoints (private edits, never live)
    -> src/content/approved.json + public/media/ (owner-approved baseline)
    -> .atlas/production/candidates/<candidateId>/ (immutable snapshot + SHA-256 manifest)
    -> Hosting Compatibility & Security Gates (inspectExport + evaluateHostingCompatibility)
    -> Deployment Adapter Boundary:
         ├─ createSimulationAdapter()              [VERIFIED_LOCALLY, zero network]
         └─ createCloudflareStaticAssetsAdapter()  [IMPLEMENTED_AWAITING_EXTERNAL_VERIFICATION, fail-closed 403]
```

The public site deployed from `out/` is 100% static HTML, CSS, JavaScript, and media. Visitors never depend on ATLAS running, Node.js servers, databases, or workstation uptime.

---

## 2. Explicit Publication State Machine (`studio/production-bridge.mjs`)

State transitions are persisted atomically in `.atlas/production/state.json` and validated by `assertTransition(from, to)` (`HTTP 409` on illegal transitions):

- `UNCONFIGURED` → `LOCAL_READY` | `CANDIDATE_PREPARED`
- `LOCAL_READY` → `CANDIDATE_PREPARED`
- `CANDIDATE_PREPARED` → `CANDIDATE_VERIFIED` | `FAILED`
- `CANDIDATE_VERIFIED` → `AWAITING_AUTHORIZATION` | `CANDIDATE_PREPARED` | `FAILED`
- `AWAITING_AUTHORIZATION` → `DEPLOYING` | `FAILED` | `CANDIDATE_VERIFIED`
- `DEPLOYING` → `VERIFYING_REMOTE` | `FAILED` | `REMOTE_STATE_UNKNOWN`
- `VERIFYING_REMOTE` → `DEPLOYED` | `FAILED` | `REMOTE_STATE_UNKNOWN`
- `DEPLOYED` → `CANDIDATE_PREPARED` | `ROLLED_BACK` | `DEPLOYING` | `AWAITING_AUTHORIZATION`
- `FAILED` → `LOCAL_READY` | `CANDIDATE_PREPARED` | `CANDIDATE_VERIFIED` | `AWAITING_AUTHORIZATION`
- `REMOTE_STATE_UNKNOWN` → `DEPLOYED` | `FAILED` | `ROLLED_BACK` | `CANDIDATE_PREPARED`
- `ROLLED_BACK` → `CANDIDATE_PREPARED` | `CANDIDATE_VERIFIED` | `AWAITING_AUTHORIZATION` | `FAILED`

### Ledger Isolation
`.atlas/production/state.json` maintains independent **`production`** and **`simulation`** sub-ledgers. Local simulation runs cannot modify `production.state`, set `lastPublishedAt`, or populate live deployment history.

---

## 3. Immutable Release Candidates & Integrity

Every call to `prepareCandidate()`:
1. Reads **only** `src/content/approved.json` (never private `draft.json` edits).
2. Validates content schema via `assertContent()`.
3. Generates or copies an isolated verified static export into `.atlas/production/candidates/rc-<timestamp>-<id>/artifact/`.
4. Audits the artifact via `assertExport()` (zero private `.atlas/`, `studio/`, credential, or draft-sentinel paths).
5. Runs `evaluateHostingCompatibility()` against Cloudflare free-tier caps.
6. Writes immutable `manifest.json` storing `approvedContentDigest`, `sourceIdentity` (works in Git or non-Git / uncommitted owner-content checkouts cleanly), `routeInventory`, `files` (per-file SHA-256), and `artifactDigest`.
7. Prunes disposable candidates beyond `MAX_RETAINED_CANDIDATES = 12` while protecting active/deployed/latest simulation targets.

Before simulation or future deployment, `verifyCandidate(id)` re-checks **three** layers:
- **Staleness:** Does `manifest.approvedContentDigest` still match current `src/content/approved.json`?
- **Tamper Detection (Integrity):** Does every file in `artifact/` (resolved through regular-directory & regular-file containment guards via `lstat`/`realpath` without following symlinks or Windows junctions) match exact SHA-256 digests without extra or missing files?
- **Workstation-Local Cryptographic Attestation (`studio/attestation.mjs`):** `prepareCandidate()` signs canonical JSON (`canonicalJson(canonicalManifestPayload(manifest))`) using a local workstation **Ed25519** private key stored strictly in `.atlas/production/keys/` (`0600`, excluded from encrypted `.atlas` backups and exports) and writes detached `attestation.json`. `verifyCandidate()` fails closed across distinct statuses: `verified`, `unsigned`, `key_missing` (for example after clean-workstation backup restore), `key_mismatch` (post-rotation / foreign key), or `invalid` (tampered manifest/signature or replay). `rotateWorkstationKey()` / `rotateAttestationKey()` provides atomic locked key rotation with bounded non-secret `rotation-history.json` logging.

> [!NOTE]
> **Trust Boundary:** Workstation-local Ed25519 attestation authenticates release candidates produced on the designated MLN workstation (pre-launch local authenticity and integrity). It is **not** an external CA certificate chain or hardware-backed KMS signature; cloud/HSM production signing remains deferred until owner-authorized launch infrastructure.

---

## 4. Concurrency Locking & Crash Reconciliation

- `.atlas/production/operation.lock` (`O_EXCL` atomic creation, `0600`) blocks concurrent candidate preparation or simulated publication (`409`).
- Stale locks left by terminated PIDs are safely detected (`process.kill(pid, 0)` → `ESRCH`), verified by lock token, and automatically recovered.
- Interrupted deployments in `inFlight` state recover safely via `reconcileInterruptedSimulation()` into `REMOTE_STATE_UNKNOWN` rather than falsely claiming `DEPLOYED` or assuming no remote upload occurred.
