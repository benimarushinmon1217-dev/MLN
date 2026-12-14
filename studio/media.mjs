import { createHash, randomUUID } from 'node:crypto';
import { constants } from 'node:fs';
import { lstat, mkdir, readdir, readFile, realpath, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { inspectReferences } from '../src/content/schema.mjs';
import { prepareDocument } from './media-pdf.mjs';
import { inspectMovie, prepareMovie } from './media-video.mjs';

const MiB = 1024 * 1024;
export const maxMediaBytes = 25 * MiB;
const maxImageBytes = 12 * MiB;
const maxDraftMediaBytes = 48 * MiB;
const maxPixels = 24_000_000;
const imageSizes = { web: 1920, small: 768, thumbnail: 256 };
const idPattern = /^[a-f0-9]{64}$/;
const managedPath = /^\/media\/([a-f0-9]{64})(-sm|-thumb)?\.(webp|pdf|mp4)$/;
const assetPath = /^\/(?:images|videos|media|downloads|resources)\/(?:[a-zA-Z\d][a-zA-Z\d_-]*\/)*[a-zA-Z\d][a-zA-Z\d_.-]*\.(jpe?g|png|webp|pdf|mp4)$/i;
const typeForExtension = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp',
  pdf: 'application/pdf', mp4: 'video/mp4',
};
const formatForExtension = { jpg: 'jpeg', jpeg: 'jpeg', png: 'png', webp: 'webp' };
const sha256 = (value) => createHash('sha256').update(value).digest('hex');

function mediaPath(id, extension, variant = 'web') {
  const suffixes = { web: '', small: '-sm', thumbnail: '-thumb' };
  return `/media/${id}${suffixes[variant]}.${extension}`;
}

function within(base, item) {
  const relative = path.relative(base, item);
  return relative.length > 0 && relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

async function ownedFile(base, ...segments) {
  const resolvedBase = await realpath(base);
  if (path.relative(base, resolvedBase)) throw new Error('Media library links and redirected paths are unavailable.');
  const file = path.join(base, ...segments);
  if (!within(base, file)) throw new Error('Media path falls outside its library.');
  const resolvedFile = await realpath(file);
  if (!within(resolvedBase, resolvedFile) || path.relative(path.join(resolvedBase, ...segments), resolvedFile) !== '') {
    throw new Error('Media library links and redirected paths are unavailable.');
  }
  const stats = await lstat(file);
  if (!stats.isFile() || stats.isSymbolicLink()) throw new Error('Media entry must be a regular file.');
  return { path: file, bytes: stats.size };
}

function requiredLabel(value, key, max, required = true) {
  if (!required && value === undefined) return '';
  if (typeof value !== 'string' || value.length > max || /[\u0000-\u001f\u007f]/u.test(value) || (required && !value.trim())) {
    throw new Error(`Provide ${key} using ${max} characters or fewer.`);
  }
  return value.trim();
}

function checkedUpload(input) {
  const name = requiredLabel(input?.name, 'a filename', 180);
  if (/[\\/:*?"<>|]/.test(name) || name !== name.normalize('NFC') || name === '.' || name === '..') {
    throw new Error('Select a file with a plain filename.');
  }
  const extension = path.extname(name).toLowerCase().slice(1);
  const type = Object.hasOwn(typeForExtension, extension) ? typeForExtension[extension] : null;
  if (!type || (input.mime && input.mime !== type)) throw new Error('Select a JPEG, PNG, WebP, PDF or MP4 with a matching file type.');
  const alt = requiredLabel(input.alt, 'alternative text', 300, type.startsWith('image/'));
  const category = requiredLabel(input.category || 'General', 'a media category', 70);
  const limit = type.startsWith('image/') ? maxImageBytes : maxMediaBytes;
  if (typeof input.data !== 'string' || input.data.length > Math.ceil(limit / 3) * 4 || !input.data.length || input.data.length % 4 !== 0) {
    throw new Error(`Media must contain base64 data and be at most ${limit / MiB} MiB.`);
  }
  const data = Buffer.from(input.data, 'base64');
  if (!data.length || data.length > limit || data.toString('base64') !== input.data) throw new Error('Media bytes or base64 encoding are invalid.');
  return { name, extension, type, alt, category, data };
}

function verifySignature(data, extension) {
  const hasAscii = (value, start = 0) => data.subarray(start, start + value.length).equals(Buffer.from(value));
  const matches = {
    jpeg: () => data.length > 4 && data.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])),
    png: () => data.length > 8 && data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
    webp: () => data.length > 12 && hasAscii('RIFF') && hasAscii('WEBP', 8) && data.readUInt32LE(4) === data.length - 8,
    pdf: () => hasAscii('%PDF-'),
    mp4: () => data.length > 12 && hasAscii('ftyp', 4),
  };
  if (!matches[formatForExtension[extension] ?? extension]()) throw new Error('Media file signature does not match its extension.');
}

async function makeImage(data, extension) {
  const input = sharp(data, { failOn: 'warning', limitInputPixels: maxPixels });
  const metadata = await input.metadata();
  const oriented = metadata.autoOrient ?? metadata;
  if (metadata.format !== formatForExtension[extension] || !oriented.width || !oriented.height ||
      oriented.width > 8000 || oriented.height > 8000 || (metadata.pages ?? 1) !== 1) {
    throw new Error('Use a single image no larger than 8000 pixels per side and 24 megapixels.');
  }

  const variants = {};
  for (const [variant, size] of Object.entries(imageSizes)) {
    const { data: bytes, info } = await input.clone().autoOrient().resize({
      width: size, height: size, fit: 'inside', withoutEnlargement: true,
    }).webp({ quality: variant === 'thumbnail' ? 78 : 87, alphaQuality: 100 }).toBuffer({ resolveWithObject: true });
    const output = await sharp(bytes).metadata();
    if (output.format !== 'webp' || output.width !== info.width || output.height !== info.height ||
        output.width > size || output.height > size || output.exif || output.xmp || output.iptc) {
      throw new Error('Generated image did not pass derivative verification.');
    }
    variants[variant] = { data: bytes, width: info.width, height: info.height };
  }
  return { width: oriented.width, height: oriented.height, variants };
}

function referencesOf(content) {
  const refs = new Map();
  for (const { kind, target, owner } of inspectReferences(content)) {
    if (kind !== 'asset' || !assetPath.test(target)) continue;
    if (!refs.has(target)) refs.set(target, []);
    refs.get(target).push(owner);
  }
  return refs;
}

function referencesOfMany(...contents) {
  const combined = new Map();
  for (const content of contents.filter(Boolean)) {
    for (const [src, owners] of referencesOf(content)) {
      combined.set(src, [...new Set([...(combined.get(src) ?? []), ...owners])]);
    }
  }
  return combined;
}

function assertId(id) {
  if (typeof id !== 'string' || !idPattern.test(id)) throw new Error('Invalid private media identifier.');
}

function describe(record, refs) {
  const usedBy = [...new Set(Object.values(record.variants).flatMap((variant) => refs.get(variant.src) ?? []))];
  return { ...record, src: record.variants.web.src, usedBy, visibility: 'private' };
}

export function createMediaLibrary({ root, state }) {
  const publicDirectory = path.resolve(root, 'public');
  const stateDirectory = path.resolve(state);
  const mediaDirectory = path.join(stateDirectory, 'media');
  const recordsDirectory = path.join(mediaDirectory, 'objects');
  if (mediaDirectory === publicDirectory || within(publicDirectory, mediaDirectory)) {
    throw new Error('Private media storage must remain outside the public directory.');
  }

  async function ensurePrivateStorage() {
    for (const directory of [stateDirectory, mediaDirectory, recordsDirectory]) {
      await mkdir(directory, { recursive: true, mode: 0o700 });
      if (path.relative(directory, await realpath(directory)) || (await lstat(directory)).isSymbolicLink()) {
        throw new Error('Private media storage cannot be a symbolic link.');
      }
    }
  }

  let mutation = Promise.resolve();
  function mutate(action) {
    const pending = mutation.then(action);
    mutation = pending.catch(() => {});
    return pending;
  }

  async function readRecord(id, optional = false) {
    assertId(id);
    try {
      if (path.relative(recordsDirectory, await realpath(recordsDirectory))) throw new Error('Private media storage cannot be a symbolic link.');
      const file = await ownedFile(recordsDirectory, id, 'record.json');
      const record = JSON.parse(await readFile(file.path, 'utf8'));
      if (record.id !== id || record.version !== 1 || !record.variants?.web ||
          !['image/webp', 'application/pdf', 'video/mp4'].includes(record.type)) {
        throw new Error('Private media record is invalid. Verify the library or restore a recovery point.');
      }
      return record;
    } catch (error) {
      if (error.code === 'ENOENT' && optional) return null;
      throw error;
    }
  }

  async function fileFor(record, variant) {
    const part = Object.hasOwn(record.variants, variant) ? record.variants[variant] : null;
    if (!part) throw new Error('This media preview variant is unavailable.');
    const extension = record.type === 'image/webp' ? 'webp' : record.type === 'video/mp4' ? 'mp4' : 'pdf';
    if (part.src !== mediaPath(record.id, extension, variant) || !idPattern.test(part.sha256) ||
        typeof part.bytes !== 'number' || part.bytes <= 0 || part.bytes > maxMediaBytes) {
      throw new Error('Private media has an invalid derivative record.');
    }
    const file = await ownedFile(recordsDirectory, record.id, `${variant}.${extension}`);
    if (file.bytes !== part.bytes) throw new Error('Private media file size no longer matches its record.');
    return { ...file, type: record.type, src: part.src, sha256: part.sha256 };
  }

  async function lookup(id, variant = 'web') {
    if (!Object.hasOwn(imageSizes, variant)) throw new Error('Invalid media preview variant.');
    const record = await readRecord(id);
    return fileFor(record, variant);
  }

  async function lookupPublic(src) {
    const match = typeof src === 'string' ? assetPath.exec(src) : null;
    if (!match) throw new Error('Invalid public media path.');
    return { ...await ownedFile(publicDirectory, ...src.slice(1).split('/')), type: typeForExtension[match[1].toLowerCase()], src };
  }

  async function approvedOrManaged(src) {
    const match = typeof src === 'string' ? managedPath.exec(src) : null;
    if (match) {
      const [, id, suffix] = match;
      const record = await readRecord(id, true);
      if (record) {
        const file = await fileFor(record, suffix === '-sm' ? 'small' : suffix === '-thumb' ? 'thumbnail' : 'web');
        if (file.src !== src) throw new Error('Media reference does not match its derivative format.');
        return file;
      }
    }
    return lookupPublic(src);
  }

  async function upload(input, existingId) {
    return mutate(async () => {
      if (existingId !== undefined && existingId !== null && existingId !== '') await readRecord(existingId);
      const { data, type, name, extension, alt, category } = checkedUpload(input);
      verifySignature(data, extension);
      const id = sha256(data);
      const duplicate = await readRecord(id, true);
      if (duplicate) return { ...describe(duplicate, new Map()), duplicate: true, replaces: existingId ?? null };

      await ensurePrivateStorage();
      const stage = path.join(recordsDirectory, `.incoming-${randomUUID()}`);
      await mkdir(stage);
      try {
        await writeFile(path.join(stage, `original.${extension}`), data, { flag: 'wx', mode: 0o600, flush: true });
        let processed;
        if (type.startsWith('image/')) processed = await makeImage(data, extension);
        else if (extension === 'pdf') processed = { variants: { web: { data: await prepareDocument(data) } } };
        else processed = await prepareMovie(data, stage);

        const outputExtension = type.startsWith('image/') ? 'webp' : extension;
        const variants = {};
        for (const [variant, output] of Object.entries(processed.variants)) {
          if (!output.data.length || output.data.length > maxMediaBytes) throw new Error('Generated media exceeds the 25 MiB delivery limit.');
          await writeFile(path.join(stage, `${variant}.${outputExtension}`), output.data, { flag: 'wx', mode: 0o600, flush: true });
          variants[variant] = {
            src: mediaPath(id, outputExtension, variant), bytes: output.data.length, sha256: sha256(output.data),
            ...(output.width && { width: output.width, height: output.height }),
          };
        }

        const record = {
          version: 1, id, name, alt, category, originalType: type, type: typeForExtension[outputExtension], originalBytes: data.length,
          ...(processed.width && { width: processed.width, height: processed.height }),
          ...(processed.duration && { duration: processed.duration }),
          variants, createdAt: new Date().toISOString(), archived: false,
          warnings: variants.web.bytes > 20 * MiB ? ['Approved file is near the 25 MiB per-file hosting ceiling.'] : [],
        };
        await writeFile(path.join(stage, 'record.json'), `${JSON.stringify(record, null, 2)}\n`, { flag: 'wx', mode: 0o600, flush: true });
        try {
          await rename(stage, path.join(recordsDirectory, id));
        } catch (error) {
          const winner = await readRecord(id, true);
          if (winner) return { ...describe(winner, new Map()), duplicate: true, replaces: existingId ?? null };
          throw error;
        }
        return { ...describe(record, new Map()), duplicate: false, replaces: existingId ?? null };
      } finally {
        await rm(stage, { recursive: true, force: true });
      }
    });
  }

  async function update(id, input, content) {
    return mutate(async () => {
      const record = await readRecord(id);
      const refs = referencesOf(content);
      if (input.alt !== undefined) record.alt = requiredLabel(input.alt, 'alternative text', 300, record.originalType.startsWith('image/'));
      if (input.category !== undefined) record.category = requiredLabel(input.category, 'a media category', 70);
      if (input.archived !== undefined) {
        if (typeof input.archived !== 'boolean') throw new Error('Invalid media archive state.');
        if (input.archived && (input.confirmation !== 'ARCHIVE' || describe(record, refs).usedBy.length > 0)) {
          throw new Error('Clear the media references and type ARCHIVE before archiving this file.');
        }
        record.archived = input.archived;
      }
      const folder = path.join(recordsDirectory, id);
      const temp = path.join(folder, `.record-${randomUUID()}.tmp`);
      try {
        await writeFile(temp, `${JSON.stringify(record, null, 2)}\n`, { flag: 'wx', mode: 0o600, flush: true });
        await rename(temp, path.join(folder, 'record.json'));
      } finally {
        await rm(temp, { force: true });
      }
      return describe(record, refs);
    });
  }

  async function remove(id, confirmation, ...contents) {
    return mutate(async () => {
      if (confirmation !== 'DELETE') throw new Error('Type DELETE to remove a private upload.');
      const record = await readRecord(id);
      const usedBy = describe(record, referencesOfMany(...contents)).usedBy;
      if (usedBy.length) throw new Error(`This file is still used by ${usedBy.join(', ')}. Remove those references and apply the local website update first.`);
      const folder = path.join(recordsDirectory, id);
      if (path.relative(recordsDirectory, await realpath(recordsDirectory)) ||
          path.relative(folder, await realpath(folder)) || !(await lstat(folder)).isDirectory()) {
        throw new Error('Private media storage cannot be a symbolic link.');
      }
      await rm(folder, { recursive: true });
      return { id, removed: true };
    });
  }

  async function list(...contents) {
    const refs = referencesOfMany(...contents);
    const names = await readdir(recordsDirectory).catch((error) => {
      if (error.code === 'ENOENT') return [];
      throw error;
    });
    const records = await Promise.all(names.filter((name) => idPattern.test(name)).map((id) => readRecord(id)));
    return records.map((record) => describe(record, refs)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async function listPublic(content) {
    const refs = referencesOf(content);
    const files = [];
    for (const directory of ['images', 'videos', 'media', 'downloads', 'resources']) {
      const entries = await readdir(path.join(publicDirectory, directory), { withFileTypes: true, recursive: true }).catch((error) => {
        if (error.code === 'ENOENT') return [];
        throw error;
      });
      for (const entry of entries) {
        if (!entry.isFile()) continue;
        const src = `/${path.relative(publicDirectory, path.join(entry.parentPath, entry.name)).split(path.sep).join('/')}`;
        if (!assetPath.test(src)) continue;
        const found = await lookupPublic(src);
        const dims = found.type.startsWith('image/') ? await sharp(found.path).metadata().catch(() => null) : null;
        files.push({
          id: src, src, name: entry.name, type: found.type, originalBytes: found.bytes, visibility: 'public',
          ...(dims && { width: dims.width, height: dims.height }), usedBy: refs.get(src) ?? [],
          warnings: found.bytes > maxMediaBytes ? ['Exceeds the 25 MiB per-file hosting limit.'] : [],
        });
      }
    }
    return files.sort((a, b) => a.src.localeCompare(b.src));
  }

  async function referencedFiles(content) {
    const files = new Map();
    for (const [src] of referencesOf(content)) {
      const match = managedPath.exec(src);
      if (!match) continue;
      const file = await approvedOrManaged(src);
      files.set(src, file);
      const record = await readRecord(match[1], true);
      if (record) {
        if (record.archived) throw new Error(`Restore archived media ${record.name} before using it.`);
        for (const variant of Object.keys(record.variants)) {
          const item = await fileFor(record, variant);
          files.set(item.src, item);
        }
      } else if (src.endsWith('.webp') && !match[2]) {
        for (const variant of ['small', 'thumbnail']) {
          const related = mediaPath(match[1], 'webp', variant);
          files.set(related, await lookupPublic(related));
        }
      }
    }
    return [...files.values()];
  }

  async function copyReferencedMedia(content, targetRoot) {
    const output = path.resolve(targetRoot, 'public', 'media');
    if (output === path.join(publicDirectory, 'media')) throw new Error('Media promotion requires an isolated target workspace.');
    const files = await referencedFiles(content);
    if (!files.length) return [];
    const parent = path.dirname(output);
    if (path.relative(parent, await realpath(parent))) throw new Error('The isolated publishing public directory cannot be a link.');
    await mkdir(output, { recursive: true });
    if (path.relative(output, await realpath(output)) || (await lstat(output)).isSymbolicLink()) {
      throw new Error('The isolated publishing media directory cannot be a link.');
    }
    for (const file of files) {
      const data = await readFile(file.path);
      const actual = sha256(data);
      if (file.sha256 && actual !== file.sha256) throw new Error(`Media integrity check failed for ${file.src}.`);
      const filename = path.basename(file.src);
      try {
        await writeFile(path.join(output, filename), data, { flag: constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL });
      } catch (error) {
        if (error.code !== 'EEXIST') throw error;
        const target = await ownedFile(output, filename);
        if (sha256(await readFile(target.path)) !== actual) throw new Error(`Isolated media path conflicts with ${file.src}.`);
      }
    }
    return files.map((file) => file.src);
  }

  async function installReferencedMedia(content, targetRoot) {
    const output = path.resolve(targetRoot, 'public', 'media');
    const files = await referencedFiles(content);
    await mkdir(output, { recursive: true });
    if (path.relative(output, await realpath(output)) || (await lstat(output)).isSymbolicLink()) {
      throw new Error('The local public media directory cannot be a link.');
    }
    const installed = [];
    for (const file of files) {
      const data = await readFile(file.path);
      const actual = sha256(data);
      if (file.sha256 && actual !== file.sha256) throw new Error(`Media integrity check failed for ${file.src}.`);
      const filename = path.basename(file.src);
      const destination = path.join(output, filename);
      if (path.dirname(destination) !== output) throw new Error('Invalid media destination.');
      try {
        await writeFile(destination, data, { flag: constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL, mode: 0o644 });
        installed.push(file.src);
      } catch (error) {
        if (error.code !== 'EEXIST') throw error;
        const existing = await readFile(destination);
        if (sha256(existing) !== actual) throw new Error(`Local media already exists with different contents: ${file.src}.`);
      }
    }
    return installed;
  }

  async function exportDraftMedia(content) {
    const payload = [];
    const ids = new Set([...referencesOf(content).keys()].map((src) => managedPath.exec(src)?.[1]).filter(Boolean));
    let bytes = 0;
    for (const id of ids) {
      const record = await readRecord(id, true);
      if (!record) continue;
      const publicFile = await lookupPublic(record.variants.web.src).catch((error) => {
        if (error.code === 'ENOENT') return null;
        throw error;
      });
      if (publicFile) continue;
      const extension = path.extname(record.name).slice(1).toLowerCase();
      if (!Object.hasOwn(typeForExtension, extension) || typeForExtension[extension] !== record.originalType) {
        throw new Error('Private media record does not identify a safe original.');
      }
      const original = await ownedFile(recordsDirectory, id, `original.${extension}`);
      bytes += original.bytes;
      if (bytes > maxDraftMediaBytes) throw new Error('Draft synchronization supports up to 48 MiB of private originals per draft. Use an encrypted backup for larger collections.');
      const data = await readFile(original.path);
      if (sha256(data) !== id) throw new Error('Private media original failed its draft synchronization integrity check.');
      payload.push({ id, name: record.name, mime: record.originalType, alt: record.alt, category: record.category, data: data.toString('base64') });
    }
    return payload;
  }

  async function importDraftMedia(payload, content) {
    if (!Array.isArray(payload) || payload.length > 200) throw new Error('Invalid draft media transfer manifest.');
    const expected = new Set([...referencesOf(content).keys()].map((src) => managedPath.exec(src)?.[1]).filter(Boolean));
    const imported = new Set();
    let bytes = 0;
    for (const item of payload) {
      if (!expected.has(item?.id) || imported.has(item.id)) throw new Error('Draft media manifest contains an unexpected or duplicate item.');
      const uploadData = checkedUpload(item);
      bytes += uploadData.data.length;
      if (bytes > maxDraftMediaBytes || sha256(uploadData.data) !== item.id) {
        throw new Error('Draft media exceeded its size limit or failed its integrity check.');
      }
      imported.add(item.id);
    }
    for (const item of payload) await upload(item);
    await referencedFiles(content);
    return [...imported];
  }

  return {
    list, listPublic, upload, update, remove, lookup, lookupPublic, approvedOrManaged, referencedFiles, copyReferencedMedia, installReferencedMedia,
    exportDraftMedia, importDraftMedia,
  };
}

export async function inspectApprovedVideo(file) {
  const stats = await lstat(file);
  if (!stats.isFile() || stats.size > maxMediaBytes) throw new Error('Video is not a regular file under the 25 MiB hosting limit.');
  return inspectMovie(await readFile(file));
}
