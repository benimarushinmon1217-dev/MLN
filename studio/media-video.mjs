import { spawn } from 'node:child_process';
import { readFile, rm, stat } from 'node:fs/promises';
import path from 'node:path';

const maximumDuration = 600;
const maximumBytes = 25 * 1024 * 1024;

function atoms(bytes, start = 0, end = bytes.length) {
  const result = [];
  let offset = start;
  for (; offset + 8 <= end; ) {
    let size = bytes.readUInt32BE(offset);
    const type = bytes.toString('latin1', offset + 4, offset + 8);
    let header = 8;
    if (size === 1) {
      if (offset + 16 > end) break;
      size = Number(bytes.readBigUInt64BE(offset + 8));
      header = 16;
    } else if (size === 0) size = end - offset;
    if (size < header || offset + size > end || result.length > 400) throw new Error('Invalid MP4 container layout.');
    result.push({ type, start: offset + header, end: offset + size });
    offset += size;
  }
  if (offset !== end) throw new Error('Incomplete MP4 container boxes.');
  return result;
}

function child(bytes, parent, kind) {
  return parent && atoms(bytes, parent.start, parent.end).find((item) => item.type === kind);
}

export function inspectMovie(bytes) {
  const top = atoms(bytes);
  if (top[0]?.type !== 'ftyp' || !top.some((atom) => atom.type === 'mdat')) throw new Error('MP4 must contain a file type and media payload.');
  const movie = top.find((atom) => atom.type === 'moov');
  const header = child(bytes, movie, 'mvhd');
  if (!header || header.end - header.start < 32) throw new Error('MP4 movie metadata is missing.');
  const long = bytes[header.start] === 1;
  const timescale = bytes.readUInt32BE(header.start + (long ? 20 : 12));
  const units = long ? Number(bytes.readBigUInt64BE(header.start + 24)) : bytes.readUInt32BE(header.start + 16);
  const duration = units / timescale;
  if (!Number.isFinite(duration) || duration <= 0 || duration > maximumDuration) throw new Error('MP4 must be playable and no longer than ten minutes.');
  const tracks = atoms(bytes, movie.start, movie.end).filter((atom) => atom.type === 'trak');
  for (const track of tracks) {
    const handler = child(bytes, child(bytes, track, 'mdia'), 'hdlr');
    if (!handler || handler.end - handler.start < 12 || bytes.toString('ascii', handler.start + 8, handler.start + 12) !== 'vide') continue;
    const dimensions = child(bytes, track, 'tkhd');
    if (!dimensions || dimensions.end - dimensions.start < 84) break;
    const width = bytes.readUInt32BE(dimensions.end - 8) / 65536;
    const height = bytes.readUInt32BE(dimensions.end - 4) / 65536;
    if (width > 0 && height > 0 && Math.max(width, height) <= 4096 && width * height <= 12_000_000) {
      return { width, height, duration: Math.round(duration * 1000) / 1000 };
    }
    break;
  }
  throw new Error('MP4 must contain a video track at or below 4096 pixels per side and 12 megapixels.');
}

function ffmpeg(args) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.env.ATLAS_FFMPEG || process.env.ATLAS_TEST_FFMPEG || 'ffmpeg', args, {
      shell: false, windowsHide: true, stdio: 'ignore', timeout: 180_000,
    });
    child.once('error', (error) => {
      if (error.code === 'ENOENT') reject(new Error('MP4 processing needs an FFmpeg executable on PATH or configured with ATLAS_FFMPEG.'));
      else reject(new Error('The workstation could not run FFmpeg. Check the configured executable.'));
    });
    child.once('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error('FFmpeg could not verify an H.264/AAC derivative. Check MP4 validity and encoder support.'));
    });
  });
}

export async function prepareMovie(bytes, stage) {
  const original = inspectMovie(bytes);
  const input = path.join(stage, 'original.mp4');
  const temp = path.join(stage, '.optimized.mp4');
  const targetRate = Math.max(160, Math.min(4500, Math.floor((maximumBytes * 8 / original.duration / 1000 - 140) * 0.92)));
  try {
    await ffmpeg([
      '-hide_banner', '-v', 'error', '-xerror', '-nostdin', '-n', '-max_alloc', '134217728', '-protocol_whitelist', 'file,pipe',
      '-f', 'mov', '-enable_drefs', '0', '-max_pixels', '12000000', '-i', input, '-map', '0:v:0', '-map', '0:a:0?',
      '-vf', "scale='min(1920,iw)':'min(1920,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2",
      '-c:v', 'libx264', '-preset', 'fast', '-crf', '23', '-maxrate', `${targetRate}k`, '-bufsize', `${targetRate * 2}k`,
      '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '112k', '-map_metadata', '-1', '-map_chapters', '-1',
      '-t', String(maximumDuration), '-movflags', '+faststart', '-threads', '2', temp,
    ]);
    if ((await stat(temp)).size > maximumBytes) throw new Error('Video derivative exceeds 25 MiB. Export a shorter source clip and retry.');
    const data = await readFile(temp);
    const optimized = inspectMovie(data);
    if (Math.abs(original.duration - optimized.duration) > 0.5) throw new Error('Video derivative duration does not match the source.');
    return { ...original, variants: { web: { ...optimized, data } } };
  } finally {
    await rm(temp, { force: true });
  }
}
