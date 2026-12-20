# 11 — Studio marketing export verification

Verified locally on 2026-12-20 UTC in the operations sprint worktree. No publishing, deployment or hosted access occurred. Mission 030 and PR #53 were untouched.

## Results

- Generated brochure and specification PDFs and print-ready HTML for all three published products, plus the company profile. The browser checked approved text, titles and links. Studio also downloaded a specification PDF and a QR image and generated a campaign URL in an isolated local session.
- Rendered 23 PDF pages, including browser print output. Reviewed the print and graphic samples for clipping and readability. The peso graphic retains the peso symbol. PDF text uses PHP with the correct amounts.
- Verified QR modules and the four-module quiet zone against the intended URL. Campaign parameters preserve existing query values and fragments. The test URLs use the reserved example origin.
- Verified that a private draft and a supplied replacement content object cannot change Studio downloads. Sample, private and future announcements are rejected. The current source contains no eligible non-sample announcements, so the announcement test uses a neutral disposable fixture.

## Fixes

- PDF footers now link to the actual destination, including long URLs. Short sections stay together across page breaks.
- Product documents include variant specifications with the showroom's labels and units.
- Graphics reject text that cannot fit instead of silently shortening it.
- Announcement exports use the public publication rules.

Next checkpoint: [12 — Search visibility](12-search-visibility.md).

## Verification

- `npm run verify:marketing` passed with 29 labeled sample files, including local Studio downloads.
- `node --test tests/atlas-marketing.test.mjs` passed 10 tests.
- `npm test` passed 33 site tests and 111 Studio tests, with no failures or skips.
- Lint, type checking, preview build and static HTTP checks passed.

## Evidence

- [Print review](images/marketing-test-print.png)
- [Graphic, peso and QR review](images/marketing-test-graphics.png)
- [Sample checksums](11-marketing-sample-manifest.json)
- The rendered sample files are in the disposable local folder `%TEMP%\mln-TEST-SAMPLE-marketing-1J46Fd`. Running the verification command creates a new folder with fresh checksums. Do not distribute these samples.

Physical QR scanning and a physical printer were not tested. Scan a final QR on a phone and check the intended destination before distribution. PDF font coverage is limited to the bundled fonts. Use the Unicode HTML print option for unsupported characters. Poppler reported missing fallback fonts on the initial render, although the reviewed text rendered.
