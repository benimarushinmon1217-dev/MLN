import { readFile } from "node:fs/promises";
import { assertNoReviewSamples } from "../scripts/check-staging-samples.mjs";
import { assertStaticStagingMedia } from "../scripts/check-staging-static-media.mjs";
import { AtlasError, regularFile } from "./core.mjs";
import { assertExport } from "./health.mjs";

export const STAGING_PAGES = Object.freeze({
  project: "mln-staging", origin: "https://mln-staging.pages.dev", branch: "main",
});

export function assertStagingDestination(destination) {
  if (destination !== STAGING_PAGES.project) throw new AtlasError("Select the mln-staging destination explicitly.", 409);
}

export async function assertStagingExport(directory, content) {
  const health = await assertExport(directory, { content, hash: true });
  assertNoReviewSamples(directory, content);
  try { assertStaticStagingMedia(directory); }
  catch (error) { throw new AtlasError(`Staging media must remain static and include verified HLS assets: ${error.message}`, 422); }
  const read = async (name) => readFile(await regularFile(directory, name), "utf8");
  const headers = await read("_headers");
  const robots = await read("robots.txt");
  const sitemap = await read("sitemap.xml");
  if (!/X-Robots-Tag:\s*noindex,\s*nofollow/i.test(headers) ||
      /Sitemap:/i.test(robots) || /<loc>/i.test(sitemap)) {
    throw new AtlasError("Staging export must disable indexing and have an empty sitemap.", 422);
  }
  for (const file of health.files.filter(({ name }) => name.endsWith(".html"))) {
    if (!/<meta\b[^>]*name="robots"[^>]*content="[^"]*noindex/i.test(await read(file.name))) {
      throw new AtlasError(`Staging page lacks noindex: ${file.name}`, 422);
    }
  }
  return health;
}

export function matchStagingDeployment(response, { deploymentId, revision }) {
  if (!deploymentId || !revision || !Array.isArray(response?.result)) return null;
  const item = response.result.find((entry) => entry.id === deploymentId &&
    entry.project_name === STAGING_PAGES.project && entry.environment === "production" &&
    entry.deployment_trigger?.metadata?.branch === STAGING_PAGES.branch &&
    entry.deployment_trigger?.metadata?.commit_hash === revision);
  if (!item) return null;
  const stage = item.latest_stage;
  return { id: item.id, status: stage?.status === "failure" || stage?.status === "canceled" ? "failure" :
    stage?.name === "deploy" && stage.status === "success" ? "success" : "active" };
}
