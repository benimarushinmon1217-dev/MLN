import { sourceDiagnostics } from "./health.mjs";
import { AtlasError, cleanLog } from "./core.mjs";

const types = new Set(["maintenance", "management", "agent"]);
const releaseStates = new Set([
  "ready", "publishing", "local", "git-accepted", "remote-building", "remote-failed",
  "deployed", "live-verified", "failed", "cancelled", "validating",
]);
const knownOutcome = /^(?:[a-z][a-z\d-]{0,60})$/u;
const blockedOutcome = /(?:password|secret|token|draft|backup|sync)/u;
const approvedStates = new Set(["local", "git-accepted", "remote-building", "remote-failed", "deployed", "live-verified"]);
const diagnosticStates = new Set(["verified", "unavailable", "failed", "redirect", "not-requested"]);

function array(value) {
  return Array.isArray(value) ? value : [];
}

function displayDate(value) {
  return typeof value === "string" && /^\d{4}-\d\d-\d\dT/u.test(value) && Number.isFinite(Date.parse(value))
    ? new Date(value).toISOString() : "Unavailable";
}

function status(value, allowed) {
  return allowed.has(value) ? value.replaceAll("-", " ") : "unavailable";
}

function amount(value) {
  return Number.isFinite(value) && value >= 0 ? String(Math.round(value)) : "Unavailable";
}

function section(lines, heading, items) {
  lines.push("", `## ${heading}`, "", ...(items.length ? items.map((item) => `- ${item}`) : ["- No recorded evidence."]));
}

function escapeField(value) {
  return cleanLog(value).slice(0, 140).replace(/[^\p{L}\p{N} _./@-]/gu, "");
}

function revision(value) {
  return /^[a-f\d]{40}(?:[a-f\d]{24})?$/u.test(value ?? "") ? value : "Unavailable";
}

function categorizedRelease(release) {
  const changes = array(release.changes);
  return [
    `${changes.filter((item) => item.section === "products" && item.action === "added").length} product additions`,
    `${changes.filter((item) => item.section === "bulletins").length} bulletin changes`,
    `${changes.filter((item) => ["home", "homepage", "company", "aboutPage", "contactPage", "about", "contact"].includes(item.section)).length} company or homepage changes`,
  ].join(", ");
}

function releaseMode(value) {
  return value === "simulated" ? "simulated remote" : value === "git" ? "configured Git destination" : "local review";
}

function publicRelease(release) {
  return release?.deployment?.mode === "git" && release.state === "live-verified" &&
    release?.live?.verified === true && revision(release.revision) !== "Unavailable";
}

function verifiedBackup(backup) {
  const entries = Array.isArray(backup) ? backup : array(backup?.archives);
  return entries.find((item) => item?.kind === "backup" && displayDate(item.verifiedAt) !== "Unavailable");
}

function measuredHealth(health) {
  if (!health || typeof health !== "object") return [];
  return [
    `Static export contains ${amount(health.routes)} HTML routes and ${amount(health.count)} files.`,
    `Export size ${amount(health.bytes)} bytes. Media ${amount(health.mediaBytes)} bytes.`,
    `Aggregate gzip payloads for the export are ${amount(health.javascriptGzip)} JavaScript bytes and ${amount(health.cssGzip)} CSS bytes.`,
    `${array(health.issues).length} issues in the captured export inspection.`,
    ...[
      ["lcp", "Largest Contentful Paint", "ms"],
      ["tbt", "Total Blocking Time", "ms"],
      ["performance", "Performance score", ""],
    ].flatMap(([key, name, unit]) => Number.isFinite(health[key]) ? [`${name} ${amount(health[key])}${unit ? ` ${unit}` : ""}.`] : []),
    ...(typeof health.cls === "number" && Number.isFinite(health.cls) ? [`Cumulative Layout Shift ${health.cls}.`] : []),
  ];
}

function diagnosticLines(diagnostics) {
  if (!diagnostics?.checkedAt) return [];
  const lines = [`Last site observation ${displayDate(diagnostics.checkedAt)}. Result ${status(diagnostics.state, diagnosticStates)}.`];
  if (typeof diagnostics.availability?.status === "number") lines.push(`Home responded with HTTP ${diagnostics.availability.status}.`);
  if (diagnostics.availability?.certificate?.validTo) lines.push(`TLS certificate expiry ${displayDate(diagnostics.availability.certificate.validTo)}.`);
  if (diagnostics.registration?.expiry) lines.push(`RDAP domain registration expiry ${displayDate(diagnostics.registration.expiry)}.`);
  if (diagnostics.search) lines.push(`Robots ${status(diagnostics.search.robots?.state, diagnosticStates)} and sitemap ${status(diagnostics.search.sitemap?.state, diagnosticStates)}.`);
  return lines;
}

function summarizedOutcomes(outcomes, management = false) {
  const rows = Array.isArray(outcomes) ? outcomes : array(outcomes?.outcomes);
  return rows.flatMap((item) => {
    const operation = item?.operation ?? item?.name;
    const outcome = item?.state ?? item?.status;
    if (typeof operation !== "string" || !knownOutcome.test(operation) || blockedOutcome.test(operation) ||
        !["passed", "success", "successful", "succeeded", "complete", "completed", "failed", "cancelled"].includes(outcome) ||
        (management && ["failed", "cancelled"].includes(outcome))) return [];
    const duration = Number.isFinite(item.durationMs) ? ` in ${amount(item.durationMs)} ms` : "";
    return [`${operation.replaceAll("-", " ")} ${outcome}${duration}. Recorded ${displayDate(item.finishedAt ?? item.checkedAt)}.`];
  }).slice(0, 15);
}

export async function generateReport({ kind, root, diagnostics, outcomes, releases, backup, synchronization, freshness, health } = {}) {
  if (!types.has(kind)) throw new AtlasError("Choose a maintenance, management, or agent report.");
  const latest = new Date();
  const labels = { maintenance: "Maintenance report", management: "Management accomplishment report", agent: "Engineering handover" };
  const lines = [`# MLN ${labels[kind]}`, "", `Generated ${latest.toISOString()}.`];
  const reviews = array(releases).filter((item) => releaseStates.has(item?.state));
  const approved = reviews.filter((item) => approvedStates.has(item.state) && revision(item.revision) !== "Unavailable");
  const live = approved.filter(publicRelease);
  const lastBackup = verifiedBackup(backup);
  const outstanding = array(freshness);
  const recordedOutcomes = summarizedOutcomes(outcomes, kind === "management");
  const jobs = Array.isArray(outcomes) ? outcomes : array(outcomes?.outcomes);
  const lastSite = diagnostics?.checkedAt ? diagnostics :
    jobs.find((item) => item?.operation === "public-diagnostics" && item.state === "succeeded")?.result;

  if (kind === "management") {
    section(lines, "Website changes", live.map((item) => `Verified public release ${displayDate(item.live?.checkedAt)} with ${categorizedRelease(item)}.`));
    section(lines, "Site observations", diagnosticLines(lastSite));
    section(lines, "Maintenance completed", [
      ...recordedOutcomes,
      ...(lastBackup ? [`Encrypted backup integrity checked ${displayDate(lastBackup.verifiedAt)}.`] : []),
    ]);
    section(lines, "Pending review", [
      `${outstanding.length} content review or validation items in the recorded inspection.`,
      `${approved.length - live.length} additional locally approved revisions await live verification in the recorded workflow.`,
      "Confirm official content, public launch authorization, and provider ownership as separate decisions.",
    ]);
  } else {
    let repository;
    try {
      repository = diagnostics?.revision ? diagnostics : root ? await sourceDiagnostics(root) : undefined;
    } catch {
      repository = undefined;
    }
    section(lines, "Repository", repository ? [
      `Branch ${escapeField(repository.branch)}. Revision ${revision(repository.revision)}.`,
      `${array(repository.changes).length} working-tree status entries. ${array(repository.suspectFiles).length} potential credential-bearing paths flagged for private review.`,
      `Node.js ${escapeField(repository.node)}.`,
    ] : []);
    section(lines, "Operations and tests", recordedOutcomes);
    section(lines, "Export inspection", measuredHealth(health));
    section(lines, "Site observations", diagnosticLines(lastSite));
    section(lines, "Publishing and recovery", [
      ...reviews.slice(0, 10).map((item) => `${status(item.state, releaseStates)} via ${releaseMode(item.deployment?.mode)}. Revision ${revision(item.revision)}. Recorded ${displayDate(item.approvedAt ?? item.createdAt)}.`),
      ...(lastBackup ? [`Encrypted backup integrity checked ${displayDate(lastBackup.verifiedAt)}.`] : []),
      ...(synchronization?.checkedAt ? [`Synchronization checked ${displayDate(synchronization.checkedAt)}.`] : []),
    ]);
    section(lines, "Pending work", [
      `${outstanding.length} content review or validation items in the recorded inspection.`,
      `${reviews.filter((item) => ["validating", "ready", "publishing", "failed", "remote-failed"].includes(item.state)).length} uncompleted release reviews in the local history.`,
      "Review the current Atlas execution record for unresolved verification gates and owner approvals.",
    ]);
    if (kind === "agent") {
      section(lines, "Verify the next change", [
        "Read AGENTS.md, docs/atlas/EXECUTION_STATE.md, and docs/atlas/RECOVERY.md.",
        "Use npm ci, npm run studio, and npm run verify:release with a local testing origin.",
        "Keep the Next.js export independent of Studio. Use an approved release base, disposable Git remotes, and isolated private draft storage.",
        "Recover into a clean workspace from an encrypted archive using studio/recovery.mjs. Reconnect provider credentials under the owner’s authorization.",
      ]);
    }
  }
  const stamp = latest.toISOString().slice(0, 10);
  return { filename: `mln-${kind}-${stamp}.md`, type: "text/markdown; charset=utf-8", data: Buffer.from(lines.join("\n") + "\n") };
}
