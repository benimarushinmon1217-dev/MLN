# MLN ED25519 SIGNING-KEY CUSTODY & TRUST CONTINUITY

## 1. Local Workstation Trust Model
- ATLAS signs release candidate manifests (`attestation.json`) using a workstation-local Ed25519 key pair stored in `<state>/production/keys/workstation-ed25519.key.pem` and `workstation-ed25519.pub.pem`.
- Private keys are **intentionally excluded** from encrypted `.atlas` backups (`studio/backup.mjs`) so backup files cannot be used to forge release attestations.

## 2. Verified Lifecycle Behavior (Mission `026` Synthetic Drill)
- **Initialization:** First candidate attestation creates `workstation-ed25519.{key,pub}.pem` and exposes `keyId` + SHA-256 SPKI `publicKeyFingerprint`.
- **Rotation (`rotateWorkstationKey`):** Generates a new Ed25519 key pair and logs the transition in `rotation-history.json`. Previously signed candidates fail closed with `key_mismatch` against the new active public key; operators must prepare and attest a fresh candidate under the rotated key.
- **Fail-Closed Controls:** Substituted trust anchors (`keyId` tamper), corrupted PEM material, and missing keys (`key_missing`) all fail closed deterministically.
- **Lost Private Key:** A lost private key **cannot be recovered** from backups. Establish a new workstation key, record the new public key fingerprint in the company custody log, and re-prepare/re-attest fresh release candidates.

## 3. Windows NTFS ACL Reality (Empirical `icacls` Verification)
- Node.js POSIX mode `0o600` on Windows **does not isolate files from inherited Windows NTFS ACLs**. Actual `icacls.exe` inspection on Windows 11 confirmed synthetic keys inherited `NT AUTHORITY\SYSTEM:(I)(F)`, `BUILTIN\Administrators:(I)(F)`, and `<Machine>\<User>:(I)(F)`.
- **Required Windows Mitigations:**
  1. Enable full-disk encryption (BitLocker) on the authorized workstation.
  2. Store `MLN_ATLAS_STATE` inside a single-user private Windows profile directory (never on a shared network drive or public folder).
  3. Restrict Windows local Administrators to authorized IT custodians only; optionally apply explicit NTFS ACL restriction (`icacls "<state>\production\keys" /inheritance:r /grant:r "%USERNAME%:(OI)(CI)F" "SYSTEM:(OI)(CI)F"` — requires explicit IT review).
- **Architectural Limitation:** Local workstation keys do not replace HSM / cloud KMS signing for multi-party production governance (`RSK-01`). If future corporate policy requires external HSM attestation, treat it as a separately authorized enhancement.
