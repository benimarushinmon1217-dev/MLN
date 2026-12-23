import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { decodePDFRawStream, PDFDocument, PDFName } from 'pdf-lib';
import QRCode from 'qrcode';
import sharp from 'sharp';
import content from '../src/content/approved.json' with { type: 'json' };
import { campaignUrl, marketingAsset } from '../studio/marketing.mjs';
import { createMediaLibrary } from '../studio/media.mjs';
import { contentPath, saveJson } from '../studio/core.mjs';
import { createDraftStore } from '../studio/drafts.mjs';
import { startStudio } from '../studio/server.mjs';

const root = path.resolve(import.meta.dirname, '..');
const origin = 'https://example.invalid';
const slug = 'electric-current-correctors';

test('campaign URLs preserve existing query and fragment and safely construct UTM parameters', () => {
  const result = new URL(campaignUrl({ url: `${origin}/products/?utm_source=old&view=list#voltshield`, source: 'Social & PR', medium: 'organic social', campaign: 'catalog-2026' }));
  assert.equal(result.origin, origin);
  assert.equal(result.hash, '#voltshield');
  assert.equal(result.searchParams.get('view'), 'list');
  assert.deepEqual(result.searchParams.getAll('utm_source'), ['Social & PR']);
  assert.equal(result.searchParams.get('utm_medium'), 'organic social');
  assert.equal(result.searchParams.get('utm_campaign'), 'catalog-2026');
  assert.throws(() => campaignUrl({ url: 'http://example.invalid/' }), /HTTPS/);
  assert.throws(() => campaignUrl({ url: 'https://operator:credential@example.invalid/' }), /credentials/);
  assert.throws(() => campaignUrl({ url: origin, source: 'x'.repeat(121) }), /visible characters/);
});

test('brochure, specification sheet and corporate profile generate branded print files from approved copy', async () => {
  for (const kind of ['brochure', 'specification', 'profile']) {
    const input = { root, content, kind, ...(kind === 'profile' ? {} : { slug }), origin };
    const html = await marketingAsset(input);
    const body = html.data.toString('utf8');
    assert.match(html.type, /^text\/html/);
    assert.match(body, /@media print/);
    assert.match(body, /Modern Life Network Incorporated/);
    assert.match(body, /data:image\/png;base64,/);
    if (kind === 'profile') {
      assert.match(body, /Corporate office/);
      assert.doesNotMatch(body, /Not supplied/);
    } else {
      for (const capacitance of [30, 60, 120]) assert.match(body, new RegExp(`${capacitance} µF`, 'u'));
      assert.match(body, /30 µF · Capacitance: 30 µF/);
      assert.match(body, /30 µF · ₱6,100/);
      assert.match(body, /60 µF · ₱8,600/);
      assert.match(body, /120 µF · ₱20,600/);
    }
    const pdf = await marketingAsset({ ...input, format: 'pdf' });
    assert.equal(pdf.type, 'application/pdf');
    const parsed = await PDFDocument.load(pdf.data);
    assert.ok(parsed.getPageCount() >= 1);
    assert.equal(parsed.getAuthor(), content.settings.siteName);
    const title = kind === 'profile' ? content.settings.siteName : content.products.find((product) => product.slug === slug).name;
    assert.equal(parsed.getTitle(), title);
  }
});

test('social and announcement images render at the social card dimensions and archived records cannot generate collateral', async () => {
  const fixture = structuredClone(content);
  const announcement = { ...fixture.bulletins[0], slug: 'test-announcement', title: 'TEST SAMPLE announcement', shortDescription: 'TEST ONLY', category: 'Test sample', image: null, publicationDate: '2000-01-01', expiresOn: undefined, isDemo: false };
  fixture.bulletins = [announcement];
  for (const [kind, recordSlug] of [['social', undefined], ['social', slug], ['announcement', announcement.slug]]) {
    const result = await marketingAsset({ root, content: fixture, kind, slug: recordSlug, origin });
    const actual = await sharp(result.data).metadata();
    assert.equal(actual.format, 'png');
    assert.equal(actual.width, 1200);
    assert.equal(actual.height, 630);
  }
  const mixed = { ...content, products: content.products.map((item) => ({ ...item, status: 'archived' })) };
  await assert.rejects(marketingAsset({ root, content: mixed, kind: 'brochure', slug, origin }), /published product/);
});

test('marketing includes a newly promoted image without copying it into the working checkout', async (t) => {
  const state = await mkdtemp(path.join(os.tmpdir(), 'atlas-marketing-test-'));
  t.after(() => rm(state, { recursive: true, force: true }));
  const media = createMediaLibrary({ root, state });
  const image = await sharp({ create: { width: 32, height: 64, channels: 4, background: '#102637' } }).png().toBuffer();
  const upload = await media.upload({ name: 'approved-product.png', mime: 'image/png', data: image.toString('base64'), alt: 'Approved product image', category: 'Products' });
  const visible = { ...content, products: content.products.map((record) => record.slug === slug ? { ...record, image: { src: upload.src, alt: upload.alt } } : record) };
  const result = await marketingAsset({ root, media, content: visible, kind: 'brochure', slug, origin });
  assert.match(result.data.toString('utf8'), /alt="Approved product image"/);
  await assert.rejects(media.lookupPublic(upload.src), { code: 'ENOENT' });
});

test('the branded QR preserves each QR module and the four-module quiet zone', async () => {
  const target = new URL('/products/?utm_source=office', origin).href;
  const result = await marketingAsset({ root, content, kind: 'qr', url: target, origin });
  assert.equal(result.type, 'image/png');
  const matrix = QRCode.create(target, { errorCorrectionLevel: 'Q' }).modules;
  const square = (matrix.size + 8) * 6;
  const { info, data } = await sharp(result.data).raw().toBuffer({ resolveWithObject: true });
  const left = Math.round((info.width - square) / 2);
  const top = 104;
  for (let y = -4; y < matrix.size + 4; y += 1) {
    for (let x = -4; x < matrix.size + 4; x += 1) {
      const sample = ((top + (y + 4) * 6 + 3) * info.width + left + (x + 4) * 6 + 3) * info.channels;
      const inside = x >= 0 && y >= 0 && x < matrix.size && y < matrix.size;
      assert.equal(data[sample] < 100, inside && Boolean(matrix.get(y, x)), `column ${x}, row ${y}`);
    }
  }
});

test('PDF documents retain clickable destinations even when the printed URL is long', async () => {
  const longOrigin = `https://${'a'.repeat(55)}.example.invalid`;
  const result = await marketingAsset({ root, content, kind: 'specification', slug, origin: longOrigin, format: 'pdf' });
  const pdf = await PDFDocument.load(result.data);
  const expected = new URL(`/products/${slug}/`, longOrigin).href;
  const destinations = pdf.getPages().flatMap((page) => {
    const annotations = page.node.Annots();
    if (!annotations) return [];
    return Array.from({ length: annotations.size() }, (_, index) => {
      const annotation = pdf.context.lookup(annotations.get(index));
      return annotation.lookup(PDFName.of('A')).lookup(PDFName.of('URI')).decodeText();
    });
  });
  assert.deepEqual(destinations, pdf.getPages().map(() => expected));
});

test('private records and sample announcements cannot generate distributable collateral', async () => {
  const demo = { ...content.bulletins[0], id: 'review-sample', slug: 'review-sample', isDemo: true };
  const sampleContent = structuredClone(content);
  sampleContent.bulletins = [demo];
  await assert.rejects(marketingAsset({ root, content: sampleContent, kind: 'announcement', slug: demo.slug, origin }), /approved announcement/);
  const privateContent = structuredClone(content);
  privateContent.products.find((item) => item.slug === slug).publication = 'private';
  await assert.rejects(marketingAsset({ root, content: privateContent, kind: 'brochure', slug, origin }), /published product/);
  const bulletin = { ...demo, slug: 'test-announcement', title: 'TEST SAMPLE announcement', shortDescription: 'TEST ONLY', category: 'Test sample', image: null, publicationDate: '2000-01-01', expiresOn: undefined, isDemo: false };
  privateContent.bulletins = [{ ...bulletin, publication: 'private' }];
  await assert.rejects(marketingAsset({ root, content: privateContent, kind: 'announcement', slug: bulletin.slug, origin }), /approved announcement/);
  privateContent.bulletins = [bulletin];
  const graphic = await marketingAsset({ root, content: privateContent, kind: 'announcement', slug: bulletin.slug, origin });
  assert.equal((await sharp(graphic.data).metadata()).width, 1200);
});

test('graphics reject text that would be omitted and announcements respect publication dates', async () => {
  const fixture = structuredClone(content);
  const product = fixture.products.find((item) => item.slug === slug);
  product.shortDescription = 'TEST '.repeat(100);
  await assert.rejects(marketingAsset({ root, content: fixture, kind: 'social', slug, origin }), /could not fit/);
  fixture.bulletins = [{ ...fixture.bulletins[0], slug: 'test-future', isDemo: false, publicationDate: '2999-01-01' }];
  await assert.rejects(marketingAsset({ root, content: fixture, kind: 'announcement', slug: 'test-future', origin }), /approved announcement/);
});

test('Studio downloads use the approved snapshot even with a private draft and supplied content', async (t) => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mln-marketing-draft-test-'));
  const root = path.join(dir, 'source');
  const state = path.join(dir, 'private');
  let studio;
  t.after(async () => { await studio?.close(); await rm(dir, { recursive: true, force: true }); });
  await saveJson(path.join(root, contentPath), content);
  const drafts = createDraftStore({ root, state });
  const workspace = await drafts.get();
  workspace.content.products.find((item) => item.slug === slug).shortDescription = 'PRIVATE TEST DRAFT ONLY';
  await drafts.save({ revision: workspace.revision, content: workspace.content, decisions: {} });
  studio = await startStudio({ root, state });
  const login = await fetch(studio.loginUrl, { redirect: 'manual' });
  assert.equal(login.status, 303);
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const response = await fetch(studio.origin + '/api/marketing', {
    method: 'POST', headers: { cookie, origin: studio.origin, 'content-type': 'application/json' },
    body: JSON.stringify({ kind: 'brochure', slug, format: 'html', content: workspace.content }),
  });
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.ok(html.includes(content.products.find((item) => item.slug === slug).shortDescription));
  assert.ok(!html.includes('PRIVATE TEST DRAFT ONLY'));
});

test('PDF text preserves peso amounts and documented variant units', async () => {
  const result = await marketingAsset({ root, content, kind: 'specification', slug, origin, format: 'pdf' });
  const pdf = await PDFDocument.load(result.data);
  const text = pdf.getPages().flatMap((page) => page.node.Contents().asArray().flatMap((ref) => {
    const stream = Buffer.from(decodePDFRawStream(pdf.context.lookup(ref)).decode()).toString('latin1');
    return [...stream.matchAll(/<([0-9a-fA-F]+)>\s*Tj/g)].map((match) => Buffer.from(match[1], 'hex').toString('latin1'));
  })).join('\n');
  for (const amount of ['PHP 6,100', 'PHP 8,600', 'PHP 20,600']) assert.ok(text.includes(amount));
  assert.ok(text.includes('30 µF · Capacitance: 30 µF'));
});
