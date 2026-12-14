import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { access, mkdir, mkdtemp, readFile, readdir, rm, rmdir, symlink, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { PDFDocument, PDFName, PDFString } from 'pdf-lib';
import sharp from 'sharp';
import { createMediaLibrary, inspectApprovedVideo } from '../studio/media.mjs';

async function workspace(t) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'atlas-media-test-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(path.join(root, 'public'));
  return { root, state: path.join(root, '.atlas') };
}

async function image(background = '#01629b') {
  return sharp({ create: { width: 1050, height: 500, channels: 3, background } }).png().withMetadata({ exif: { IFD0: { Copyright: 'ATLAS_METADATA_SENTINEL' } } }).toBuffer();
}

function uploadInput(data, changes) {
  return { name: 'product.png', mime: 'image/png', data: data.toString('base64'), alt: 'Product packaging', category: 'Products', ...changes };
}

test('private media stays outside public, keeps originals, and generates checked image variants', async (t) => {
  const paths = await workspace(t);
  const library = createMediaLibrary(paths);
  const original = await image();
  const item = await library.upload(uploadInput(original));
  assert.equal(item.visibility, 'private');
  assert.equal(item.originalBytes, original.length);
  assert.equal(item.width, 1050);
  assert.equal(item.height, 500);
  assert.match(item.src, /^\/media\/[a-f\d]{64}\.webp$/);
  assert.deepEqual(await readdir(path.join(paths.root, 'public')), []);
  assert.deepEqual(await readFile(path.join(paths.state, 'media', 'objects', item.id, 'original.png')), original);

  for (const [variant, width] of [['web', 1050], ['small', 768], ['thumbnail', 256]]) {
    const file = await library.lookup(item.id, variant);
    const output = await readFile(file.path);
    const actual = await sharp(output).metadata();
    assert.equal(actual.width, width);
    assert.equal(actual.format, 'webp');
    assert.equal(actual.exif, undefined);
    assert.equal(actual.xmp, undefined);
    assert.equal(output.includes(Buffer.from('ATLAS_METADATA_SENTINEL')), false);
    assert.ok(output.length < original.length);
  }

  const duplicate = await library.upload(uploadInput(original, { name: 'repeated.png', alt: 'Duplicate upload' }));
  assert.equal(duplicate.duplicate, true);
  assert.equal(duplicate.id, item.id);
  assert.equal(duplicate.alt, item.alt);

  const replacement = await library.upload(uploadInput(await image('#9d6418')), item.id);
  assert.equal(replacement.replaces, item.id);
  assert.notEqual(replacement.id, item.id);
  assert.equal((await library.list({ products: [{ image: { src: item.src } }] })).find((record) => record.id === item.id).usedBy[0], 'content.products[0].image.src');
  assert.ok(await library.lookup(item.id));
  assert.ok(await library.lookup(replacement.id));
});

test('media rejects corrupt types and unsafe paths and protects references during archiving', async (t) => {
  const library = createMediaLibrary(await workspace(t));
  const data = await image();
  await assert.rejects(library.upload(uploadInput(data, { name: '../unsafe.png' })), /plain filename/);
  await assert.rejects(library.upload(uploadInput(data, { mime: 'image/jpeg' })), /matching file type/);
  await assert.rejects(library.upload(uploadInput(data, { data: '====' })), /base64/);
  await assert.rejects(library.upload(uploadInput(Buffer.from('not an image'))), /signature/);
  await assert.rejects(library.upload(uploadInput(data, { alt: '' })), /alternative text/);
  await assert.rejects(library.lookup('../../../private'), /Invalid private media/);
  await assert.rejects(library.lookupPublic('/images/../secret.png'), /Invalid public media/);
  const item = await library.upload(uploadInput(data));
  const used = { homepage: { hero: { media: { src: item.src } } } };
  await assert.rejects(library.update(item.id, { archived: true }, {}), /type ARCHIVE/);
  await assert.rejects(library.update(item.id, { archived: true, confirmation: 'ARCHIVE' }, used), /Clear the media references/);
  const archived = await library.update(item.id, { archived: true, confirmation: 'ARCHIVE' }, {});
  assert.equal(archived.archived, true);
  await assert.rejects(library.referencedFiles(used), /Restore archived media/);
  const restored = await library.update(item.id, { archived: false, category: 'Homepage' }, used);
  assert.equal(restored.category, 'Homepage');
  assert.equal(restored.archived, false);
  assert.equal((await library.referencedFiles(used)).length, 3);
});

test('private upload deletion requires confirmation and no draft or approved references', async (t) => {
  const library = createMediaLibrary(await workspace(t));
  const item = await library.upload(uploadInput(await image()));
  const draft = { products: [{ image: { src: item.src } }] };
  const approved = { bulletins: [{ image: { src: item.src } }] };
  assert.equal((await library.list({}, approved))[0].usedBy.length, 1);
  await assert.rejects(library.remove(item.id, 'DELETE', draft, approved), /still used/);
  await assert.rejects(library.remove(item.id, 'DELETE', {}, approved), /still used/);
  await assert.rejects(library.remove(item.id, 'WRONG', {}, {}), /Type DELETE/);
  assert.deepEqual(await library.remove(item.id, 'DELETE', {}, {}), { id: item.id, removed: true });
  assert.deepEqual(await library.list({}, {}), []);
});

test('isolated publication and Git draft transport include referenced media only', async (t) => {
  const primaryPaths = await workspace(t);
  const library = createMediaLibrary(primaryPaths);
  const selected = await library.upload(uploadInput(await image()));
  const unmatched = await library.upload(uploadInput(await image('#4d2b88')));
  const approved = { homepage: { hero: { image: { src: selected.src, alt: selected.alt } } } };
  const target = await workspace(t);
  await assert.rejects(library.copyReferencedMedia(approved, primaryPaths.root), /isolated target/);
  const paths = await library.copyReferencedMedia(approved, target.root);
  assert.deepEqual(paths.sort(), Object.values(selected.variants).map(({ src }) => src).sort());
  assert.deepEqual(await readdir(path.join(target.root, 'public', 'media')), paths.map((entry) => path.basename(entry)).sort());
  await assert.rejects(access(path.join(target.root, 'public', unmatched.src)), { code: 'ENOENT' });
  await library.copyReferencedMedia(approved, target.root);
  assert.deepEqual(await readdir(path.join(primaryPaths.root, 'public')), []);

  const exported = await library.exportDraftMedia(approved);
  assert.deepEqual(exported.map(({ id }) => id), [selected.id]);
  const recipient = createMediaLibrary(await workspace(t));
  await assert.rejects(recipient.importDraftMedia([{ ...exported[0], data: unmatched.variants.web.sha256 }], approved), /integrity|encoding/);
  await assert.rejects(recipient.importDraftMedia(exported, {}), /unexpected/);
  assert.deepEqual(await recipient.importDraftMedia(exported, approved), [selected.id]);
  assert.deepEqual((await recipient.list(approved)).map(({ id }) => id), [selected.id]);
  assert.deepEqual((await recipient.referencedFiles(approved)).map(({ sha256 }) => sha256), (await library.referencedFiles(approved)).map(({ sha256 }) => sha256));

  const privateFile = await library.lookup(selected.id);
  const untampered = await readFile(privateFile.path);
  const changed = Buffer.from(untampered);
  changed[changed.length - 1] = changed[changed.length - 1] ^ 0x01;
  await writeFile(privateFile.path, changed);
  await assert.rejects(library.copyReferencedMedia(approved, target.root), /integrity/);
});

test('isolated publication refuses a linked public target', async (t) => {
  const primaryPaths = await workspace(t);
  const target = await workspace(t);
  const linked = path.join(target.root, 'public');
  await rmdir(linked);
  try {
    await symlink(path.join(primaryPaths.root, 'public'), linked, 'junction');
  } catch (error) {
    if (!['EACCES', 'EPERM', 'ENOTSUP'].includes(error.code)) throw error;
    t.skip('This process cannot create directory links.');
    return;
  }
  const library = createMediaLibrary(primaryPaths);
  const media = await library.upload(uploadInput(await image()));
  await assert.rejects(library.copyReferencedMedia({ image: { src: media.src } }, target.root), /cannot be a link/);
  assert.deepEqual(await readdir(path.join(primaryPaths.root, 'public')), []);
});

test('PDF uploads rebuild static pages and deny interactive or unverifiable documents', async (t) => {
  const library = createMediaLibrary(await workspace(t));
  const source = await PDFDocument.create();
  source.addPage().drawText('Authorized fixture document');
  source.setAuthor('ATLAS_PRIVATE_PDF_METADATA');
  const pdfInput = (data) => uploadInput(Buffer.from(data), { name: 'product-specification.pdf', mime: 'application/pdf', alt: '' });
  const item = await library.upload(pdfInput(await source.save({ useObjectStreams: false })));
  const verifiedFile = await library.lookup(item.id);
  const flattened = await PDFDocument.load(await readFile(verifiedFile.path));
  assert.equal(flattened.getPageCount(), 1);
  assert.equal(flattened.getAuthor(), undefined);
  assert.equal(item.type, 'application/pdf');
  const out = await workspace(t);
  assert.deepEqual(await library.copyReferencedMedia({ resources: [{ file: item.src }] }, out.root), [item.src]);
  const linked = { bulletins: [{ body: `Read the [document](${item.src}).`, bodyFormat: 'markdown' }] };
  assert.deepEqual((await library.referencedFiles(linked)).map(({ src }) => src), [item.src]);

  await assert.rejects(library.upload(pdfInput(await source.save())), /classic cross-reference/);
  source.catalog.set(PDFName.of('OpenAction'), PDFString.of('unsupported entry'));
  await assert.rejects(library.upload(pdfInput(await source.save({ useObjectStreams: false }))), /actions.*flattened/);
});

test('approved public movies are interpreted and fit the provider size limit', async () => {
  const source = path.resolve('public', 'videos', 'mln-company-promo.mp4');
  const movie = await inspectApprovedVideo(source);
  assert.ok(movie.width >= 640);
  assert.ok(movie.height >= 360);
  assert.ok(movie.duration > 10);
});

test('configured FFmpeg rebuilds a playable MP4', { skip: !process.env.ATLAS_TEST_FFMPEG }, async (t) => {
  const paths = await workspace(t);
  const library = createMediaLibrary(paths);
  const fixture = path.join(paths.root, 'fixture.mp4');
  execFileSync(process.env.ATLAS_TEST_FFMPEG, ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=c=blue:s=320x240:d=1', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', fixture], { timeout: 30_000 });
  const clip = await library.upload(uploadInput(await readFile(fixture), { name: 'Approved clip.mp4', mime: 'video/mp4', alt: '' }));
  const file = await library.lookup(clip.id);
  assert.equal(file.type, 'video/mp4');
  const verified = await inspectApprovedVideo(file.path);
  assert.equal(verified.duration, 1);
  assert.equal(verified.width, 320);
});
