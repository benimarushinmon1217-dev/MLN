import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { lstatSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { videoManifest } from "../hosting/static-media/video-manifest.mjs";

function exportedFiles(directory) {
  const files = new Set();
  const visit = (current, relative = "") => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const name = relative ? relative + "/" + entry.name : entry.name;
      const fullPath = path.join(current, entry.name);
      const info = lstatSync(fullPath);
      assert.ok(!info.isSymbolicLink(), "Unexpected linked staging asset: " + name);
      if (info.isDirectory()) visit(fullPath, name);
      else {
        assert.ok(info.isFile(), "Unexpected staging asset type: " + name);
        files.add(name);
      }
    }
  };
  visit(directory);
  return files;
}

export function assertNoPagesFunctionArtifacts(directory) {
  const files = exportedFiles(directory);
  const functionArtifacts = [...files].filter((name) =>
    name === "_worker.js" || name === "_routes.json" || name.split("/").some((part) => part.toLowerCase() === "functions"));
  assert.deepEqual(functionArtifacts, [], "Workers Free staging must not package a Pages Function, worker, or route file.");
  return true;
}

export function assertStaticStagingMedia(directory) {
  const root = path.resolve(directory);
  const files = exportedFiles(root);
  assertNoPagesFunctionArtifacts(root);
  let hlsReferences = 0;

  for (const [url, entry] of Object.entries(videoManifest)) {
    const mp4Relative = url.slice(1);
    const mp4Path = path.join(root, ...mp4Relative.split("/"));
    const mp4Info = lstatSync(mp4Path);
    assert.ok(mp4Info.isFile() && !mp4Info.isSymbolicLink(), "Missing static MP4 fallback: " + url);
    const mp4 = readFileSync(mp4Path);
    assert.equal(mp4.byteLength, entry.bytes, "Static MP4 size mismatch: " + url);
    assert.equal(createHash("sha256").update(mp4).digest("hex"), entry.sha256, "Static MP4 digest mismatch: " + url);

    const stem = path.posix.basename(url, ".mp4");
    const hlsPrefix = "videos/hls/" + stem + "/";
    const playlistName = hlsPrefix + "index.m3u8";
    assert.ok(files.has(playlistName), "Missing static HLS playlist: " + playlistName);
    const playlist = readFileSync(path.join(root, ...playlistName.split("/")), "utf8");
    assert.ok(playlist.startsWith("#EXTM3U") && /#EXT-X-ENDLIST\s*$/u.test(playlist),
      "HLS playlist must be a complete VOD playlist: " + playlistName);

    const references = [];
    for (const line of playlist.split(/\r?\n/u).map((value) => value.trim()).filter(Boolean)) {
      if (line.startsWith("#EXT-X-MAP:")) {
        const match = /URI="([^"]+)"/u.exec(line);
        assert.ok(match, "HLS initialization map must name a local asset: " + playlistName);
        references.push(match[1]);
      } else if (!line.startsWith("#")) {
        references.push(line);
      }
    }
    assert.ok(references.length >= 2, "HLS playlist must include an initialization segment and media segments: " + playlistName);
    for (const reference of references) {
      assert.ok(!/^(?:[a-z][a-z0-9+.-]*:|[\\/])/iu.test(reference) && !reference.split(/[\\/]/u).includes(".."),
        "HLS playlist reference must stay within its static video directory: " + reference);
      const asset = path.posix.join(hlsPrefix, reference);
      assert.ok(files.has(asset), "Missing static HLS asset: " + asset);
      hlsReferences++;
    }
  }

  return { videos: Object.keys(videoManifest).length, hlsReferences };
}
