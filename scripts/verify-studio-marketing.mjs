import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { PDFDocument } from 'pdf-lib';
import sharp from 'sharp';
import content from '../src/content/approved.json' with { type: 'json' };
import { publishedProducts } from '../src/lib/publication-policy.mjs';
import { campaignUrl, marketingAsset } from '../studio/marketing.mjs';
import { startStudio } from '../studio/server.mjs';

const root = path.resolve(import.meta.dirname, '..');
const directory = await mkdtemp(path.join(os.tmpdir(), 'mln-TEST-SAMPLE-marketing-'));
const origin = 'https://example.invalid';
const manifest = [];
async function save(name, data) {
  const filename = 'TEST-SAMPLE-' + name;
  await writeFile(path.join(directory, filename), data);
  manifest.push({ filename, bytes: Buffer.byteLength(data), sha256: createHash('sha256').update(data).digest('hex') });
  return path.join(directory, filename);
}
await writeFile(path.join(directory, 'README.txt'), 'LOCAL TEST SAMPLES ONLY. Do not distribute. URLs use example.invalid. The announcement is a neutral disposable fixture.\n');

const documents = [
  ...publishedProducts(content.products).flatMap((product) => ['brochure', 'specification'].map((kind) => ({ kind, slug: product.slug }))),
  { kind: 'profile' },
];
const browser = await chromium.launch({ channel: process.env.MLN_BROWSER_CHANNEL || 'chrome' });
try {
  const page = await browser.newPage({ viewport: { width: 900, height: 1100 } });
  for (const input of documents) {
    const name = [input.slug, input.kind].filter(Boolean).join('-');
    const html = await marketingAsset({ root, content, origin, ...input, format: 'html' });
    const htmlPath = await save(name + '.html', html.data);
    await page.goto(pathToFileURL(htmlPath).href);
    const target = origin + (input.kind === 'profile' ? '/about/' : '/products/' + input.slug + '/');
    assert.equal(await page.locator('footer a').getAttribute('href'), target);
    const expectedTitle = input.kind === 'profile' ? content.settings.siteName : content.products.find((item) => item.slug === input.slug).name;
    assert.equal(await page.locator('h1').textContent(), expectedTitle);
    const source = input.kind === 'profile' ? content.aboutPage : content.products.find((item) => item.slug === input.slug);
    const expectedText = input.kind === 'profile'
      ? [source.overview.description, source.purpose, source.mission, source.vision, ...source.values.map((value) => value.description)]
      : [source.shortDescription, input.kind === 'brochure' ? source.body : '', source.priceLabel,
        ...(source.variants ?? []).flatMap((variant) => [variant.name, variant.priceLabel, variant.flyerGuidance])];
    const rendered = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
    for (const value of expectedText.filter(Boolean)) assert.ok(rendered.includes(value.replace(/\s+/g, ' ').trim()), name + ' missing approved text');

    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + ' HTML overflow');
    await save(name + '-browser-print.pdf', await page.pdf({ printBackground: true, preferCSSPageSize: true }));
    const pdf = await marketingAsset({ root, content, origin, ...input, format: 'pdf' });
    const parsed = await PDFDocument.load(pdf.data);
    assert.equal(parsed.getTitle(), expectedTitle);
    assert.ok(parsed.getPageCount() > 0);
    await save(name + '.pdf', pdf.data);
  }
  const fixture = structuredClone(content);
  fixture.bulletins = [{ ...content.bulletins[0], slug: 'test-announcement', title: 'TEST SAMPLE announcement',
    shortDescription: 'TEST ONLY', category: 'Test sample', image: null, publicationDate: '2000-01-01', expiresOn: undefined, isDemo: false }];
  for (const input of [{ kind: 'social' }, { kind: 'social', slug: documents[0].slug }, { kind: 'announcement', slug: 'test-announcement' }, { kind: 'qr', url: origin + '/products/?utm_source=test' }]) {
    const asset = await marketingAsset({ root, content: fixture, origin, ...input });
    const metadata = await sharp(asset.data).metadata();
    if (input.kind !== 'qr') assert.deepEqual([metadata.width, metadata.height], [1200, 630]);
    await save(input.kind + (input.kind === 'social' && input.slug ? '-product' : '') + '.png', asset.data);
  }
  const pesoFixture = structuredClone(content);
  const priced = pesoFixture.products.find((item) => item.slug === documents[0].slug);
  priced.shortDescription = (priced.variants ?? []).map((variant) => variant.priceLabel).filter(Boolean).join(' · ') || priced.priceLabel;
  const pesoGraphic = await marketingAsset({ root, content: pesoFixture, origin, kind: 'social', slug: priced.slug });
  await save('peso-graphic.png', pesoGraphic.data);
  const campaign = campaignUrl({ url: origin + '/products/?view=list#voltshield', source: 'local test', medium: 'print', campaign: 'test-sample' });
  assert.equal(new URL(campaign).searchParams.get('utm_source'), 'local test');
  await save('campaign.txt', Buffer.from(campaign + '\n'));
  const gallery = '<!doctype html><meta charset="utf-8"><style>body{font:20px Arial;background:#eee}img{max-width:560px;display:block}section{display:inline-block;vertical-align:top;margin:12px}</style><h1>LOCAL TEST SAMPLES ONLY</h1>' +
    manifest.filter((item) => item.filename.endsWith('.png')).map((item) => '<section><h2>' + item.filename + '</h2><img src="' + item.filename + '"></section>').join('');
  await writeFile(path.join(directory, 'review.html'), gallery);
  await page.setViewportSize({ width: 1200, height: 1000 });
  await page.goto(pathToFileURL(path.join(directory, 'review.html')).href);
  await save('graphics-review.png', await page.screenshot({ fullPage: true }));
  await page.close();
  const state = await mkdtemp(path.join(os.tmpdir(), 'mln-marketing-studio-test-'));
  let studio, context;
  try {
    studio = await startStudio({ root, state });
    context = await browser.newContext({ acceptDownloads: true });
    const ui = await context.newPage();
    await ui.goto(studio.loginUrl);
    await ui.goto(studio.origin + '/#marketing');
    const form = ui.locator('form').filter({ has: ui.getByRole('button', { name: 'Download asset' }) });
    await form.locator('[name=kind]').selectOption('specification');
    await form.locator('[name=slug]').selectOption(documents[0].slug);
    await form.locator('[name=format]').selectOption('pdf');
    const [download] = await Promise.all([ui.waitForEvent('download'), form.getByRole('button', { name: 'Download asset' }).click()]);
    const downloaded = await readFile(await download.path());
    assert.equal((await PDFDocument.load(downloaded)).getTitle(), content.products.find((item) => item.slug === documents[0].slug).name);
    await save('studio-download.pdf', downloaded);
    await form.locator('[name=kind]').selectOption('qr');
    await form.locator('[name=url]').fill(origin + '/products/?utm_source=test');
    const [qr] = await Promise.all([ui.waitForEvent('download'), form.getByRole('button', { name: 'Download asset' }).click()]);
    assert.equal((await sharp(await readFile(await qr.path())).metadata()).format, 'png');
    const campaignForm = ui.locator('form').filter({ has: ui.getByRole('button', { name: 'Generate campaign URL' }) });
    await campaignForm.locator('[name=url]').fill(origin + '/products/?view=list#voltshield');
    await campaignForm.locator('[name=source]').fill('local test');
    await campaignForm.locator('[name=medium]').fill('print');
    await campaignForm.locator('[name=campaign]').fill('test-sample');
    await campaignForm.getByRole('button', { name: 'Generate campaign URL' }).click();
    await ui.waitForFunction(() => document.querySelector('#campaign-result')?.textContent.includes('utm_campaign=test-sample'));
    const url = new URL(await ui.locator('#campaign-result').textContent());
    assert.equal(url.searchParams.get('view'), 'list');
    assert.equal(url.hash, '#voltshield');
  } finally {
    await context?.close();
    await studio?.close();
    await rm(state, { recursive: true, force: true });
  }
  await writeFile(path.join(directory, 'manifest.json'), JSON.stringify({ origin, files: manifest }, null, 2) + '\n');
  console.log(JSON.stringify({ directory, files: manifest.length, documents: documents.length }, null, 2));
} finally {
  await browser.close();
}
