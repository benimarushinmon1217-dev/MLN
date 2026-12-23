import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, statSync } from "node:fs";
import { basename, isAbsolute, join, relative, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import videoCollection from "../src/content/video-collection.json" with { type: "json" };

const root = fileURLToPath(new URL("../", import.meta.url));
const hlsRoot = join(root, "public", "videos", "hls");
const maxAssetBytes = 25 * 1024 * 1024;
const ffmpeg = process.env.ATLAS_TEST_FFMPEG?.trim() || process.env.FFMPEG_PATH?.trim() || "ffmpeg";

for (const clip of videoCollection) {
  const match = /^\/videos\/([^/]+)\.mp4$/u.exec(clip.src);
  assert.ok(match, "HLS source must use a flat MP4 path: " + clip.src);
  const name = basename(match[1]);
  const input = join(root, "public", clip.src.slice(1));
  const destination = join(hlsRoot, name);
  mkdirSync(hlsRoot, { recursive: true });
  const staging = mkdtempSync(join(hlsRoot, `.${name}-`));

  try {
    const result = spawnSync(ffmpeg, [
      "-hide_banner", "-loglevel", "error", "-y", "-i", input,
      "-c", "copy",
      "-hls_time", "4",
      "-hls_playlist_type", "vod",
      "-hls_segment_type", "fmp4",
      "-hls_fmp4_init_filename", "init.mp4",
      "-hls_segment_filename", "segment_%03d.m4s",
      "index.m3u8",
    ], { cwd: staging, stdio: "inherit", windowsHide: true });
    if (result.error) throw result.error;
    if (result.status !== 0) throw new Error(`FFmpeg failed for ${clip.id} (${result.status ?? result.signal}).`);

    const playlist = readFileSync(join(staging, "index.m3u8"), "utf8");
    assert.match(playlist, /^#EXTM3U/m);
    assert.match(playlist, /#EXT-X-ENDLIST/);
    const targets = [
      ...[...playlist.matchAll(/#EXT-X-MAP:[^\r\n]*URI="([^"]+)"/gu)].map(([, target]) => target),
      ...playlist.split(/\r?\n/u).filter((line) => line && !line.startsWith("#")),
    ];
    assert.ok(targets.includes("init.mp4"), `Missing fMP4 init segment for ${clip.id}`);
    assert.ok(targets.some((target) => target.endsWith(".m4s")), `Missing fMP4 segments for ${clip.id}`);
    for (const target of targets) {
      assert.ok(!target.startsWith("/") && !target.includes("..") && !target.includes("\\"), `Unsafe HLS URI: ${target}`);
      const file = resolve(staging, target);
      const withinStaging = relative(staging, file);
      assert.ok(withinStaging && !isAbsolute(withinStaging) && !withinStaging.startsWith(".."), `HLS URI escapes output directory: ${target}`);
      assert.ok(statSync(file).size > 0 && statSync(file).size <= maxAssetBytes, `Invalid Pages HLS asset size: ${target}`);
    }
    assert.ok(readdirSync(staging).every((entry) => /^[a-zA-Z0-9._-]+$/u.test(entry)), `Unsafe generated file name for ${clip.id}`);

    rmSync(destination, { recursive: true, force: true });
    renameSync(staging, destination);
    console.log(`Generated HLS for ${clip.id}: ${targets.length - 1} media segments.`);
  } catch (error) {
    rmSync(staging, { recursive: true, force: true });
    throw error;
  }
}
