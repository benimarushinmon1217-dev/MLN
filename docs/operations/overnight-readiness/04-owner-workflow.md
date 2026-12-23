# 04 — Staff workflow review

## Owner guide

1. Open **Products** and select VoltShield. Edit the short summary or expand **Descriptions & applications** for the full text. Studio saves privately on this computer.
2. To replace an image, upload the test image in **Media library**, then choose it under **Images, gallery & linked downloads**. Add a description for screen readers. The previous upload remains available.
3. Expand **Specifications & model options** to edit variants. For a bulletin, open **News & announcements** and choose **New news & announcement**.
4. When finished, select **Mark ready for review**. Open **Preview website**, select **Preview my changes**, and choose the page and Desktop or Mobile view. Wait for the preview to finish.
5. Open **Review & publish** and check the ready items. An authorized operator can prepare a release snapshot, inspect its changes and checks, then enter the confirmation shown to approve it locally. Online publishing requires separate authorization and configuration.
6. To restore previous approved content, open the completed release and choose **Prepare rollback**. Review and approve the new local revision. Keep the previous release and its history.

Deleting a published record marks it for removal after separate approval. Deleting a private draft removes that draft. Studio asks for `DELETE` and explains the effect. If a background operation is running, wait for it to finish before editing. If saving fails, keep the tab open and retry saving.

The screenshots show the corrected review action after a disposable edit. [Desktop](images/owner-review-desktop.png) · [Mobile](images/owner-review-mobile.png)

## Local evidence

On 2026-12-20, an isolated Studio checkout used disposable content and a test image. The browser exercised the VoltShield summary, image replacement and variant field, bulletin creation, website preview, review, release preparation, local approval and rollback. The approved content file matched its original Git revision after rollback. No online deployment was performed.

The review action was unavailable immediately after editing a published item. It now becomes available as soon as the item becomes a private draft, and the guidance updates at the same time. Desktop 1440 × 900 and mobile 390 × 844 screenshots show the action. Browser regression coverage checks the transition and mobile overflow.

The isolated preview and release builds used the real site build with an offline dependency cache. The disposable checkout shortened its release verification command to the release build. This exercise did not repeat the full release audit or test a hosted deployment.

Next — Rehearse the clean local release candidate and complete final verification. Mission 030 and PR #53 remain untouched.
