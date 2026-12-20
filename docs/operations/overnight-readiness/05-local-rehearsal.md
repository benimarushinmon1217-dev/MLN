# 05 — Clean local release rehearsal

Status — Passed for the non-indexable preview.

- A fresh local clone of commit `77cafae6eb780bcecbc6ff9c8913b4bfbb52c620` used tree `fd58083c18095152053912c45ecac9a0530b5a07`. The clone had its remote removed and a clean working tree after verification.
- Dependencies installed from the existing offline npm cache with lifecycle scripts disabled. The site origin was the reserved example.invalid address. No production origin or credentials were used.
- `npm run verify:release -- --preview` exited 0. The export contained 193 files and 33,016,445 bytes across 17 pages. Its sitemap contained zero URLs.
- The export fingerprint was `dbd1352112d8088b9cb8c67b34995cb5248fb17e4430e3c6dc054b9453ca1495`. It is SHA-256 over sorted UTF-8 relative paths, each followed by a NUL, byte length, NUL, file SHA-256 in hex and newline. Paths use forward slashes.
- Budgets passed with 228,154/250,000 gzip JS bytes, 39,256/45,000 gzip CSS bytes, 2,248,517/4,194,304 image bytes and 26,938,865/30,000 video bytes.

This fingerprint identifies the local preview export. It does not authorize publication or establish a signed production release. The disposable checkout was removed after recording the results.

Next — Consolidate the final verification and owner handover.
