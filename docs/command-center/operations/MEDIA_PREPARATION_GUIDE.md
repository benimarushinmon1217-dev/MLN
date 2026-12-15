# MLN Media Preparation & Performance Sustainability Guide

**Audience:** Content Operators, Content Reviewers, and Technical Administrators  
**Purpose:** Keep MLN's visual quality high while preserving fast loading performance and staying within established VELOCITY budgets.

---

## 1. Supported File Formats
ATLAS Content Studio accepts and validates only these formats:
- **Images:** `JPEG` (`.jpg` / `.jpeg`), `PNG` (`.png`), `WebP` (`.webp`). *(Note: `AVIF` is **not** supported.)*
- **Video:** `MP4` (`.mp4`, H.264/AAC with `faststart` `moov` atom; FFmpeg required for re-encoding).
- **Documents:** `PDF` (`.pdf`, non-interactive/static only; PDFs with JavaScript or interactive forms are rejected).

## 2. Recommended Dimensions, Aspect Ratios & Compression
| Asset Type | Recommended Max Dimensions | Aspect Ratio | Preferred Format | Target File Size |
| :--- | :--- | :--- | :--- | :--- |
| Product hero / gallery photo | `1200 × 900 px` (or `1600 px` longest edge) | `4:3` or `16:10` | `WebP` (quality 78–82) | `60–150 KB` |
| Executive / corporate portrait | `800 × 1000 px` | `4:5` | `WebP` (quality 80) | `50–110 KB` |
| News / bulletin cover | `1200 × 675 px` | `16:9` | `WebP` (quality 78–82) | `60–140 KB` |
| Brand mark / transparent logo | `512 × 512 px` | `1:1` | `WebP` or `PNG` | `< 50 KB` |
| Showroom video clip | `1280 × 720` or `1920 × 1080` (`<= 30 fps`) | `16:9` | `MP4` (H.264, `faststart`) | `< 12 MB` *(hard host cap `25 MiB`)* |
| Spec sheet / brochure | Standard A4 / Letter | Portrait | Flattened `PDF` | `< 2 MB` |

## 3. Replace vs. Add Discipline (Preventing Orphan Bloat)
- **Replace obsolete images** rather than uploading new filenames while leaving old unused files in `public/images/`.
- Avoid duplicate uploads of the same photo with slightly different filenames (`photo-final.jpg`, `photo-final-2.jpg`).
- Periodically ask the Technical Administrator to run `npm run studio:media-audit` to detect unreferenced orphans before they accumulate against the aggregate budget.
- Always preview new media in **`Preview website`** (both desktop and phone widths) and run `npm run verify:budgets` before approving a release batch.

## 4. Aggregate 4 MiB Image Budget Headroom Analysis (CRITICAL)

### Current Measured State (`npm run verify:budgets`)
- **Exported images (`out/images/` + `out/social/`):** `4,035,025 B` (`3.85 MiB`)
- **Current VELOCITY ceiling:** `4,194,304 B` (`4.00 MiB`)
- **Remaining headroom:** **`159,279 B` (`155.5 KiB`, or `3.8%` of ceiling)**
- **Other current ceilings (comfortable headroom):**
  - `runtimeDeps`: `3 / 3`
  - `jsGzip`: `226,105 / 250,000 B` (`9.6%` headroom)
  - `cssGzip`: `39,263 / 45,000 B` (`12.7%` headroom)
  - `videos`: `26,938,865 / 30,000,000 B` (`10.2%` headroom)

### Why Four Different Limits Must Not Be Confused
1. **Initial page transfer weight (Customer UX):** Only the images rendered on a single route (typically 1–4 images) load for a visitor—not the entire `out/images/` folder.
2. **Per-image size (Single-file efficiency):** Individual product or bulletin images should stay `<= 150 KB` in WebP so mobile connections load rapidly.
3. **Aggregate static export image ceiling (`4 MiB` in `scripts/check-performance-budgets.mjs`):** Sums *every* image across all products, bulletins, executive portraits, and generated social cards in `out/`.
4. **Hosting platform limits (Cloudflare Pages):** Allows up to `20,000` files and `25 MiB` *per individual file*—far higher than the `4 MiB` aggregate image budget.

### Practical Impact on Future Catalog Growth
At `155.5 KiB` remaining headroom, adding **even two new 100 KB WebP product photos** (or one unoptimized PNG) will fail `npm run verify:budgets`.

### Governance Decision (No Automatic Budget Increase)
**LEGACY does NOT automatically raise the `4 MiB` budget ceiling.** Instead, when future company catalog expansion legitimately exceeds `4,194,304 B`:
1. **First**, optimize existing large PNGs (for example, converting approved reference PNGs like `voltshield-carton-reference.png` [`910 KB`] to WebP *only with owner content approval*) and quarantine confirmed orphans.
2. **Second**, if legitimate optimized catalog growth still requires more aggregate storage, the Technical Administrator should submit a formal **Budget Governance Proposal** to the Executive Owner recommending:
   - Keeping strict **per-image** and **per-route initial transfer** budgets tight (preserving customer mobile performance), while
   - Adjusting the **aggregate catalog image ceiling** (for example, to `8 MiB` or `12 MiB`) only with explicit owner sign-off.
