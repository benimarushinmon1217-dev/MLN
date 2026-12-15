import { inspectReferences, validateContent } from "../src/content/schema.mjs";
import { planPublicFiles } from "../scripts/public-files.mjs";
import { projection } from "./drafts.mjs";
import { freshness } from "./health.mjs";
import { inspectWorkspaceFreshness } from "./freshness.mjs";
import { time } from "./core.mjs";

function summarizeScope(checks, scopes) {
  const relevant = checks.filter((check) => scopes.includes(check.scope));
  const blockingCount = relevant.filter((check) => check.status === "block").length;
  const warningCount = relevant.filter((check) => check.status === "warn").length;
  const manualCount = relevant.filter((check) => check.status === "manual").length;
  const passCount = relevant.filter((check) => check.status === "pass").length;

  let status = "ready";
  if (blockingCount > 0) status = "blocked";
  else if (manualCount > 0) status = "manual_approval_required";
  else if (warningCount > 0) status = "attention";

  return { status, passCount, warningCount, blockingCount, manualCount };
}

export function createReleaseReadiness({
  root,
  drafts,
  config,
  publishing,
  schedules,
  backup,
  mediaLifecycle,
  operations,
  productionBridge,
} = {}) {
  async function evaluate() {
    const checks = [];

    const [
      workspaceRes,
      approvedRes,
      settingsRes,
      pubRes,
      localRes,
      schedulesRes,
      backupsRes,
      auditRes,
      batchesRes,
      bridgeRes,
    ] = await Promise.all([
      drafts.get().then((data) => ({ ok: true, data })).catch((error) => ({ ok: false, error })),
      drafts.approved().then((data) => ({ ok: true, data })).catch((error) => ({ ok: false, error })),
      config.read().then((data) => ({ ok: true, data })).catch((error) => ({ ok: false, error })),
      publishing.readiness().then((data) => ({ ok: true, data })).catch((error) => ({ ok: false, error })),
      operations.localReadiness().then((data) => ({ ok: true, data })).catch((error) => ({ ok: false, error })),
      schedules.list().then((data) => ({ ok: true, data })).catch((error) => ({ ok: false, error })),
      backup.list().then((data) => ({ ok: true, data })).catch((error) => ({ ok: false, error })),
      mediaLifecycle.audit().then((data) => ({ ok: true, data })).catch((error) => ({ ok: false, error })),
      mediaLifecycle.listBatches().then((data) => ({ ok: true, data })).catch((error) => ({ ok: false, error })),
      productionBridge ? productionBridge.getStatus().then((data) => ({ ok: true, data })).catch((error) => ({ ok: false, error })) : Promise.resolve({ ok: false, error: null }),
    ]);

    // 1. Approved content validation
    let approvedErrors = [];
    if (!approvedRes.ok) {
      checks.push({
        id: "approved-content",
        category: "Content",
        scope: "both",
        status: "block",
        title: "Approved content readable and valid",
        explanation: `Approved content could not be loaded: ${approvedRes.error.message}`,
        actionRoute: "#publishing",
      });
    } else {
      approvedErrors = validateContent(approvedRes.data);
      checks.push({
        id: "approved-content",
        category: "Content",
        scope: "both",
        status: approvedErrors.length ? "block" : "pass",
        title: "Approved content schema validation",
        explanation: approvedErrors.length
          ? `${approvedErrors.length} schema issue(s) found in approved content: ${approvedErrors[0]}`
          : `Approved content passed schema validation (${inspectReferences(approvedRes.data).length} content references checked).`,
        actionRoute: "#publishing",
      });
    }

    // 2. Draft workspace validation
    if (!workspaceRes.ok) {
      checks.push({
        id: "draft-content",
        category: "Content",
        scope: "preview",
        status: "block",
        title: "Studio draft workspace",
        explanation: `Draft workspace could not be loaded: ${workspaceRes.error.message}`,
        actionRoute: "#overview",
      });
    } else {
      const draftProjection = projection(workspaceRes.data, true);
      const draftErrors = validateContent(draftProjection);
      checks.push({
        id: "draft-content",
        category: "Content",
        scope: "preview",
        status: draftErrors.length ? "warn" : "pass",
        title: "Draft preview content validation",
        explanation: draftErrors.length
          ? `${draftErrors.length} field(s) in current draft need attention before applying changes: ${draftErrors[0]}`
          : "Draft preview content passes schema checks.",
        actionRoute: "#products",
      });
    }

    // 3. Content freshness
    const freshnessIssues = approvedRes.ok ? freshness(approvedRes.data) : [];
    checks.push({
      id: "content-freshness",
      category: "Content",
      scope: "both",
      status: freshnessIssues.length ? "warn" : "pass",
      title: "Content freshness & expiry dates",
      explanation: freshnessIssues.length
        ? `${freshnessIssues.length} item(s) reached a review or expiration date (${freshnessIssues[0].detail}).`
        : "No approved items have expired or reached their scheduled review date.",
      actionRoute: "#bulletins",
    });

    // 4. Draft vs approved synchronization
    const readyCount = pubRes.ok ? pubRes.data.readyCount : 0;
    const baseMatches = localRes.ok ? localRes.data.baseMatches : false;
    checks.push({
      id: "draft-sync",
      category: "Workflow",
      scope: "both",
      status: !localRes.ok || !baseMatches ? "warn" : "pass",
      title: "Draft alignment with approved content",
      explanation: !localRes.ok
        ? `Unable to compare draft against approved content: ${localRes.error.message}`
        : !baseMatches
          ? "Local approved content changed after this draft started. Reconcile or refresh before applying changes."
          : readyCount > 0
            ? `Draft aligns with approved content; ${readyCount} record(s) marked ready for review.`
            : "Draft aligns with approved content with no pending local apply conflicts.",
      actionRoute: "#publishing",
    });

    // 5. Missing required media & static export file plan
    let missingMediaCount = auditRes.ok ? auditRes.data.missingReferencedFiles.length : 0;
    let publicPlanError = "";
    if (approvedRes.ok) {
      try {
        planPublicFiles(root, { MLN_BUILD_MODE: "preview" }, approvedRes.data);
      } catch (error) {
        publicPlanError = error.message;
      }
    }
    checks.push({
      id: "required-media",
      category: "Media",
      scope: "both",
      status: publicPlanError || missingMediaCount > 0 || !auditRes.ok ? "block" : "pass",
      title: "Required public media availability",
      explanation: publicPlanError
        ? `Public export asset inventory check failed: ${publicPlanError}`
        : missingMediaCount > 0
          ? `${missingMediaCount} approved /media/ reference(s) are missing from public/media/.`
          : !auditRes.ok
            ? `Media audit could not complete: ${auditRes.error.message}`
            : "All required UI assets and referenced public media files are present.",
      actionRoute: "#mediaLifecycle",
    });

    // 6. Media lifecycle & quarantine integrity
    const auditBlocking = auditRes.ok ? auditRes.data.blockingErrors : [];
    const batchWarnings = batchesRes.ok
      ? [...batchesRes.data.warnings, ...batchesRes.data.batches.flatMap((b) => b.integrityWarnings || [])]
      : [batchesRes.error.message];
    const orphanCount = auditRes.ok ? auditRes.data.counts.orphan : 0;
    checks.push({
      id: "media-lifecycle",
      category: "Media",
      scope: "both",
      status: auditBlocking.length > 0 || batchWarnings.length > 0
        ? "block"
        : orphanCount > 0
          ? "warn"
          : "pass",
      title: "Media lifecycle audit & quarantine integrity",
      explanation: auditBlocking.length > 0
        ? `Fail-closed media protection active (${auditBlocking[0].source}): ${auditBlocking[0].message}`
        : batchWarnings.length > 0
          ? `Quarantine history integrity warning: ${batchWarnings[0]}`
          : orphanCount > 0
            ? `${orphanCount} unreferenced orphan media file(s) detected in public/media/ (recoverable quarantine optional).`
            : "No unreferenced media orphans or quarantine integrity warnings detected.",
      actionRoute: "#mediaLifecycle",
    });

    // 7. Scheduled publications
    const scheduleItems = schedulesRes.ok ? schedulesRes.data : [];
    const failedSchedules = scheduleItems.filter((s) => s.state === "failed");
    const pendingSchedules = scheduleItems.filter((s) => s.state === "scheduled" || s.state === "running");
    checks.push({
      id: "schedules",
      category: "Scheduling",
      scope: "production",
      status: !schedulesRes.ok || failedSchedules.length > 0
        ? "block"
        : pendingSchedules.length > 0
          ? "warn"
          : "pass",
      title: "Scheduled publications",
      explanation: !schedulesRes.ok
        ? `Schedule ledger could not be read: ${schedulesRes.error.message}`
        : failedSchedules.length > 0
          ? `${failedSchedules.length} scheduled job(s) failed and require operator review.`
          : pendingSchedules.length > 0
            ? `${pendingSchedules.length} scheduled publication(s) pending (next due ${pendingSchedules[0].when}).`
            : "No pending or failed publication schedules.",
      actionRoute: "#publishing",
    });

    // 8. Backup & recovery readiness
    const archiveList = backupsRes.ok ? backupsRes.data : [];
    const hasBackupDest = settingsRes.ok ? Boolean(settingsRes.data.backupDestination) : false;
    checks.push({
      id: "backups",
      category: "Recovery",
      scope: "production",
      status: !backupsRes.ok || archiveList.length === 0 ? "warn" : "pass",
      title: "Encrypted backup & handover readiness",
      explanation: !backupsRes.ok
        ? `Backup directory could not be inspected: ${backupsRes.error.message}`
        : archiveList.length === 0
          ? "No encrypted backup or handover archives found on this workstation yet."
          : `${archiveList.length} verified archive(s) recorded locally (latest: ${archiveList[0].name}).${hasBackupDest ? " External backup destination configured." : ""}`,
      actionRoute: "#backup",
    });

    // 9. Production origin, Git release base, and deployment config (sanitized)
    const originReady = pubRes.ok ? pubRes.data.originReady : false;
    const baseState = pubRes.ok ? pubRes.data.baseState : "missing";
    const deploymentMode = settingsRes.ok ? settingsRes.data.deploymentMode : "disabled";
    const productionReadyConfig = originReady && baseState === "matching";
    checks.push({
      id: "origin-and-release-base",
      category: "Configuration",
      scope: "production",
      status: productionReadyConfig ? "pass" : "block",
      title: "Canonical HTTPS origin & Git release base",
      explanation: !originReady
        ? "Production canonical HTTPS .com origin is not configured (placeholder origin blocks public release builds; preview builds remain unaffected)."
        : baseState !== "matching"
          ? `Committed Git release base status is "${baseState}" and does not match the draft baseline.`
          : `Production origin configured and Git base matches (deployment mode: ${deploymentMode}).`,
      actionRoute: "#config",
    });

    // 10. Mandatory manual MLN owner sign-off gate
    checks.push({
      id: "company-sign-off",
      category: "Governance",
      scope: "production",
      status: "manual",
      title: "MLN owner content & launch authorization",
      explanation: "Formal company sign-off on VoltShield electrical ratings, product variants, CardioVolt claims, legal/leadership permissions, domain ownership, and launch approval must be confirmed manually outside Studio.",
      actionRoute: "#docs",
    });

    if (productionBridge && !bridgeRes.ok && bridgeRes.error) {
      checks.push({
        id: "production-bridge",
        category: "Recovery",
        scope: "both",
        status: "block",
        title: "Production bridge state ledger integrity",
        explanation: bridgeRes.error.message,
        actionRoute: "#publishing",
      });
    }

    const previewReadiness = summarizeScope(checks, ["preview", "both"]);
    const productionReadiness = summarizeScope(checks, ["production", "both"]);

    const safeConfig = settingsRes.ok
      ? {
          deploymentMode: settingsRes.data.deploymentMode,
          productionBranch: settingsRes.data.productionBranch,
          releaseRef: settingsRes.data.releaseRef,
          originReady,
          hasBackupDestination: Boolean(settingsRes.data.backupDestination),
          hasDraftRemote: Boolean(settingsRes.data.draftRemote),
          hasSimulationRemote: Boolean(settingsRes.data.simulationRemote),
          cloudflareConfigured: Boolean(settingsRes.data.cloudflareAccount && settingsRes.data.cloudflareProject),
        }
      : null;

    const workspaceFreshness = await inspectWorkspaceFreshness({ root, productionBridge, allowFetch: false }).catch(() => null);
    if (workspaceFreshness) {
      if (workspaceFreshness.hasGit && (workspaceFreshness.syncStatus === "behind" || workspaceFreshness.syncStatus === "diverged")) {
        checks.push({
          id: "workstation-engineering-freshness",
          category: "Operations",
          scope: "both",
          status: "block",
          title: "Workstation engineering synchronization",
          explanation: `Local workspace is ${workspaceFreshness.syncStatus} relative to origin/main (${workspaceFreshness.behindCount ?? "?"} commit(s) behind). Run the controlled update workflow before treating this workspace as release-ready.`,
          actionRoute: "#operations",
        });
      } else {
        checks.push({
          id: "workstation-engineering-freshness",
          category: "Operations",
          scope: "both",
          status: "pass",
          title: "Workstation engineering synchronization",
          explanation: workspaceFreshness.hasGit
            ? `Workspace engineering matches origin/main (${workspaceFreshness.syncStatus}).`
            : "Non-Git restored workspace verified locally.",
          actionRoute: "#operations",
        });
      }

      if (workspaceFreshness.previewBuild.exists && workspaceFreshness.previewBuild.staleRelativeToApproved) {
        checks.push({
          id: "preview-build-freshness",
          category: "Operations",
          scope: "both",
          status: "block",
          title: "Preview export freshness",
          explanation: "Approved content was modified after the latest preview export; rebuild preview before validation.",
          actionRoute: "#publishing",
        });
      } else if (!workspaceFreshness.previewBuild.exists) {
        checks.push({
          id: "preview-build-freshness",
          category: "Operations",
          scope: "production",
          status: "block",
          title: "Preview export freshness",
          explanation: "No local static export (out/index.html) is present in this workspace yet.",
          actionRoute: "#publishing",
        });
      }
    }

    return {
      schemaVersion: 1,
      evaluatedAt: time(),
      readOnly: true,
      freshness: workspaceFreshness,
      previewReadiness,
      productionReadiness,
      summary: {
        readyForReviewCount: readyCount,
        missingMediaCount,
        orphanMediaCount: orphanCount,
        pendingScheduleCount: pendingSchedules.length,
        failedScheduleCount: failedSchedules.length,
        backupArchiveCount: archiveList.length,
        quarantineBatchCount: batchesRes.ok ? batchesRes.data.batches.length : 0,
      },
      configuration: safeConfig,
      productionBridge: bridgeRes.ok ? {
        holdingMode: bridgeRes.data.holdingMode,
        productionEnabled: bridgeRes.data.productionEnabled,
        hasCandidate: bridgeRes.data.approvedVsDeployed.hasCandidate,
        candidateCurrent: bridgeRes.data.approvedVsDeployed.candidateCurrent,
        state: bridgeRes.data.production.state,
        simulationCount: bridgeRes.data.simulation.deployments?.length ?? 0,
      } : null,
      checks,
    };
  }

  return { evaluate };
}
