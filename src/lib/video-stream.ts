export function hlsManifestForMp4(src: string): string | null {
  const match = /^\/videos\/([^/]+)\.mp4$/u.exec(src);
  return match ? `/videos/hls/${match[1]}/index.m3u8` : null;
}
