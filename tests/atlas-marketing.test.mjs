import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { PDFDocument } from 'pdf-lib';
import QRCode from 'qrcode';
import sharp from 'sharp';
import content from '../src/content/approved.json' with { type: 'json' };
import { campaignUrl, marketingAsset } from '../studio/marketing.mjs';
import { createMediaLibrary } from '../studio/media.mjs';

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
  const demo = content.bulletins.find((entry) => entry.isDemo);
  for (const [kind, recordSlug] of [['social', undefined], ['social', slug], ['announcement', demo.slug]]) {
    const result = await marketingAsset({ root, content, kind, slug: recordSlug, origin });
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
