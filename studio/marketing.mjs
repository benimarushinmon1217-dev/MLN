import { readFile, realpath } from 'node:fs/promises';
import path from 'node:path';
import { PDFDocument, PDFString, PageSizes, StandardFonts, rgb } from 'pdf-lib';
import QRCode from 'qrcode';
import sharp from 'sharp';
import { isPublicAssetPath } from '../src/content/schema.mjs';
import { publishedBulletins } from '../src/lib/publication-policy.mjs';
import { specificationFields } from '../src/lib/specification-fields.mjs';

const palette = { ink: '#102637', navy: '#142f4b', accent: '#005b91', gold: '#d8b26e', paper: '#f7f4ee', quiet: '#426071' };
const documentKinds = new Set(['brochure', 'specification', 'profile']);
const safeSlug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const imageExtension = /\.(?:jpeg|jpg|png|webp|avif)$/i;

function label(value, maximum = 120) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, maximum);
}

function escapeMarkup(value) {
  return String(value).replace(/[&<>"']/g, (match) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[match]);
}

function httpsUrl(value) {
  if (typeof value !== 'string' || value.length > 1400 || /[\u0000-\u0020\u007f]/.test(value)) throw new Error('Enter an absolute HTTPS URL up to 1400 characters.');
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error('Enter an absolute HTTPS URL.');
  }
  if (url.protocol !== 'https:' || url.username || url.password) throw new Error('Campaign and QR links require HTTPS and cannot include credentials.');
  return url;
}

export function campaignUrl({ url, source, medium, campaign, term, content }) {
  const target = httpsUrl(url);
  for (const [key, value] of Object.entries({ source, medium, campaign, term, content })) {
    if (value === undefined || value === '') continue;
    if (typeof value !== 'string' || value.length > 120 || /[\u0000-\u001f\u007f]/.test(value) || !value.trim()) {
      throw new Error(`UTM ${key} must contain 1–120 visible characters.`);
    }
    target.searchParams.set(`utm_${key}`, value.trim());
  }
  return target.href;
}

function published(item) {
  return item && (item.publication === undefined || item.publication === 'published') && (item.status === undefined || item.status === 'published');
}

function forExport(content, kind, slug) {
  if (!content?.settings?.siteName || !content.aboutPage) throw new Error('Marketing tools require validated approved content.');
  const company = content.settings.siteName;
  if (kind === 'profile') {
    const about = content.aboutPage;
    const office = content.contactPage?.information;
    const sections = [
      ['Company overview', [about.overview.description, about.purpose]],
      ['Mission', [about.mission]], ['Vision', [about.vision]],
      ['Values', about.values.map((value) => `${value.title}: ${value.description}`)],
      ['Leadership', about.leadership.map((person) => `${person.name} · ${person.position}`)],
      ['Corporate office', (office?.fields ?? []).filter((field) => field.value !== office.unavailableValue).map((field) => `${field.label}: ${field.value}`)],
    ];
    return { company, title: company, tagline: about.tagline, formatLabel: 'Corporate profile', sections, filename: 'mln-corporate-profile' };
  }

  if (kind === 'announcement') {
    const entry = publishedBulletins(content.bulletins ?? []).find((record) => record.slug === slug && published(record));
    if (!entry) throw new Error('Select an approved announcement.');
    return {
      company, title: entry.title, tagline: entry.shortDescription, image: entry.image,
      formatLabel: entry.category,
      filename: `mln-announcement-${entry.slug}`,
    };
  }

  if (kind === 'social' && !slug) {
    return {
      company, title: company, tagline: content.aboutPage.tagline || content.company.title,
      image: content.settings.socialImage ?? content.homepage?.hero?.image ?? null, formatLabel: '', filename: 'mln-social-preview',
    };
  }

  const product = content.products?.find((record) => record.slug === slug && published(record));
  if (!product || product.isPlaceholder) throw new Error('Select a published product with confirmed product information.');
  const variants = (product.variants ?? []).map((variant) => [variant.name, variant.priceLabel].filter(Boolean).join(' · '));
  const guides = (product.variants ?? []).filter((variant) => variant.flyerGuidance).map((variant) => `${variant.name}: ${variant.flyerGuidance}`);
  function specificationRows(values) {
    return Object.entries(values ?? {}).map(([key, value]) => {
      const field = specificationFields.find((item) => item.id === key);
      const name = field?.name ?? key;
      return `${name}: ${value}${field?.unit ? ` ${field.unit}` : ''}`;
    });
  }
  const specifications = specificationRows(product.specifications)
    .concat((product.additionalSpecifications ?? []).map(({ label: name, value }) => `${name}: ${value}`));
  const variantSpecifications = (product.variants ?? []).flatMap((variant) =>
    specificationRows(variant.specifications).map((row) => `${variant.name} · ${row}`));
  const sections = [
    ['Product information', [product.shortDescription, ...(kind === 'brochure' ? [product.body] : [])]],
    ['Variants', variants], ['Published specifications', specifications], ['Variant specifications', variantSpecifications], ['Listed pricing', [product.priceLabel]], ['Supplied flyer guidance', guides],
  ];
  return {
    company, title: product.name, tagline: product.shortDescription, image: product.image,
    formatLabel: kind === 'specification' ? 'Product specification sheet' : kind === 'brochure' ? 'Product brochure' : product.category,
    sections, filename: `mln-${product.slug}-${kind}`,
  };
}

async function localImage({ root, media }, source, options) {
  if (!isPublicAssetPath(source?.src) || !imageExtension.test(source.src)) return null;
  let file;
  if (source.src.startsWith('/media/') && media) {
    file = (await media.approvedOrManaged(source.src)).path;
  } else {
    const publicDirectory = path.resolve(root, 'public');
    const candidate = path.join(publicDirectory, ...source.src.slice(1).split('/'));
    const actual = await realpath(candidate).catch((error) => {
      if (error.code === 'ENOENT') return null;
      throw error;
    });
    if (!actual || path.relative(candidate, actual) !== '') return null;
    file = actual;
  }
  return sharp(await readFile(file), { limitInputPixels: 32_000_000, failOn: 'warning' })
    .autoOrient().resize({ withoutEnlargement: true, ...options }).png().toBuffer({ resolveWithObject: true });
}

async function logoImage(services, size) {
  return localImage(services, { src: '/images/mln-mark-transparent.webp' }, { width: size, height: size, fit: 'inside' });
}

function htmlData(image) {
  return image ? `data:image/png;base64,${image.data.toString('base64')}` : '';
}

function textSections(asset) {
  return asset.sections.map(([heading, items]) => [heading, items.filter(Boolean)]).filter(([, items]) => items.length);
}

async function documentHtml(services, asset, link) {
  const logo = await logoImage(services, 125);
  const image = await localImage(services, asset.image, { width: 1000, height: 600, fit: 'inside' });
  const intro = asset.tagline && !asset.sections[0]?.[1].includes(asset.tagline) ? `<p class="lead">${escapeMarkup(asset.tagline)}</p>` : '';
  const sections = textSections(asset).map(([heading, rows]) => `<section><h2>${escapeMarkup(heading)}</h2>${rows.map((row) => `<p>${escapeMarkup(row)}</p>`).join('')}</section>`).join('');
  return Buffer.from(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeMarkup(asset.title)}</title><style>
  :root{color-scheme:light;--ink:${palette.ink};--navy:${palette.navy};--gold:${palette.gold};--paper:${palette.paper};--accent:${palette.accent}}
  *{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:1rem/1.53 Arial,sans-serif}main{max-width:850px;margin:auto;background:white;padding:clamp(1.2rem,7vw,3.5rem);min-height:100vh}header{padding:1.35rem 0 1rem;border-top:6px solid var(--navy);border-bottom:1px solid var(--gold)}.brand{display:flex;align-items:center;gap:.6rem;color:var(--accent);font-weight:700}.brand img{width:46px;height:auto}h1{font:700 clamp(2rem,7vw,3.8rem)/1.07 Georgia,serif;margin:.7rem 0;color:var(--navy)}h2{font-size:1.2rem;color:var(--accent);margin:1.4em 0 .4em}p{margin:.35em 0 .85em;white-space:pre-line}.format{text-transform:uppercase;letter-spacing:.13em;font-size:.75rem;margin-top:1.3rem}.lead{font-size:1.12rem}figure{margin:1rem 0;padding:1rem;background:var(--paper);border-left:2px solid var(--gold);text-align:center}figure img{width:auto;max-width:100%;max-height:260px}footer{border-top:1px solid var(--gold);padding-top:1rem;margin-top:1.6rem;font-size:.875rem;overflow-wrap:anywhere}a{color:var(--accent)}section{break-inside:avoid}@media print{main{padding:0;min-height:0}body{background:white}@page{size:A4;margin:16mm}}
  </style></head><body><main><header><div class="brand">${logo ? `<img alt="" src="${htmlData(logo)}">` : ''}${escapeMarkup(asset.company)}</div><p class="format">${escapeMarkup(asset.formatLabel)}</p><h1>${escapeMarkup(asset.title)}</h1>${intro}</header>
  ${image ? `<figure><img src="${htmlData(image)}" alt="${escapeMarkup(asset.image.alt ?? '')}"></figure>` : ''}${sections}<footer>${link ? `<a href="${escapeMarkup(link)}">${escapeMarkup(link)}</a>` : escapeMarkup(asset.company)}</footer></main></body></html>`, 'utf8');
}

function pdfText(text, font) {
  const formatted = String(text).replaceAll('₱', 'PHP ').replace(/\s+/gu, ' ').trim();
  try {
    font.encodeText(formatted);
  } catch {
    throw new Error('This text requires characters outside the bundled PDF font. Export the Unicode HTML version and print it to PDF.');
  }
  return formatted;
}

function wrapText(value, fits) {
  const lines = [];
  let line = '';
  for (const original of value.split(/\s+/).filter(Boolean)) {
    let word = original;
    while (!fits(word)) {
      let end = word.length;
      while (end > 1 && !fits(word.slice(0, end))) end -= 1;
      if (end <= 1) break;
      if (line) lines.push(line);
      lines.push(word.slice(0, end));
      word = word.slice(end);
      line = '';
    }
    const next = line ? `${line} ${word}` : word;
    if (!line || fits(next)) line = next;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function pdfColor(hex) {
  const number = Number.parseInt(hex.slice(1), 16);
  return rgb(((number >> 16) & 255) / 255, ((number >> 8) & 255) / 255, (number & 255) / 255);
}

async function documentPdf(services, asset, link) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(asset.title);
  pdf.setAuthor(asset.company);
  const body = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const serif = await pdf.embedFont(StandardFonts.TimesRomanBold);
  const ink = pdfColor(palette.ink);
  const accent = pdfColor(palette.accent);
  const gold = pdfColor(palette.gold);
  const [width, height] = PageSizes.A4;
  const margin = 52;
  const profile = asset.filename === 'mln-corporate-profile';
  const bottom = margin + (profile ? 24 : 31);
  const logo = await logoImage(services, 180);
  const logoPdf = logo ? await pdf.embedPng(logo.data) : null;
  let page;
  let y;

  function nextPage() {
    page = pdf.addPage(PageSizes.A4);
    page.drawRectangle({ x: margin, y: height - 53, width: width - 2 * margin, height: 5, color: accent });
    const brand = pdfText(asset.company, bold);
    const left = logoPdf ? margin + 37 : margin;
    if (logoPdf) {
      const size = logoPdf.scaleToFit(29, 23);
      page.drawImage(logoPdf, { ...size, x: margin, y: height - 85 });
    }
    page.drawText(brand, { x: left, y: height - 76, size: Math.min(10, 10 * (width - margin - left) / bold.widthOfTextAtSize(brand, 10)), font: bold, color: accent });
    y = height - 110;
  }

  function lines(value, { font = body, size = profile ? 10 : 11, color = ink, step = profile ? 13 : 16 } = {}) {
    const text = pdfText(value, font);
    const rendered = wrapText(text, (part) => font.widthOfTextAtSize(part, size) <= width - margin * 2);
    const space = (rendered.length - 1) * step;
    if (y - space < bottom && height - 110 - space >= bottom) nextPage();
    for (const line of rendered) {
      if (y < bottom) nextPage();
      page.drawText(line, { x: margin, y, size, font, color });
      y -= step;
    }
  }

  nextPage();
  lines(asset.formatLabel.toUpperCase(), { font: bold, size: 9, color: accent, step: 30 });
  lines(asset.title, { font: serif, size: 32, step: 34 });
  if (asset.tagline && !asset.sections[0]?.[1].includes(asset.tagline)) lines(asset.tagline);
  const image = await localImage(services, asset.image, { width: 1000, height: 600, fit: 'inside' });
  if (image) {
    const photo = await pdf.embedPng(image.data);
    const size = photo.scaleToFit(width - 2 * margin, 181);
    if (y - size.height < margin + 33) nextPage();
    page.drawImage(photo, { ...size, x: (width - size.width) / 2, y: y - size.height });
    y -= size.height + 19;
  }
  for (const [heading, rows] of textSections(asset)) {
    const sectionGap = profile ? 7 : 9;
    const headingStep = profile ? 18 : 21;
    const rowStep = profile ? 13 : 16;
    const countLines = (value, font, size) => wrapText(pdfText(value, font), (part) =>
      font.widthOfTextAtSize(part, size) <= width - margin * 2).length;
    const sectionHeight = sectionGap + countLines(heading, bold, profile ? 13 : 14) * headingStep +
      rows.reduce((total, row) => total + countLines(row, body, profile ? 10 : 11) * rowStep + (profile ? 3 : 4), 0);
    if (y < bottom + sectionGap + headingStep ||
        (y - sectionHeight < bottom && height - 110 - sectionHeight >= bottom)) nextPage();
    y -= sectionGap;
    lines(heading, { font: bold, color: accent, size: profile ? 13 : 14, step: headingStep });
    for (const row of rows) {
      lines(row);
      y -= profile ? 3 : 4;
    }
  }
  const pages = pdf.getPages();
  for (const [index, item] of pages.entries()) {
    item.drawLine({ start: { x: margin, y: 47 }, end: { x: width - margin, y: 47 }, thickness: 1, color: gold });
    const number = `${index + 1} / ${pages.length}`;
    const available = width - 2 * margin - body.widthOfTextAtSize(number, 8) - 16;
    const footer = pdfText(link ?? asset.company, body);
    const caption = body.widthOfTextAtSize(footer, 8) <= available ? footer : link ? 'View online' : 'Company information';
    item.drawText(caption, { x: margin, y: 31, size: 8, font: body, color: accent });
    if (link) {
      const annotation = pdf.context.obj({
        Type: 'Annot', Subtype: 'Link', Rect: [margin, 28, margin + body.widthOfTextAtSize(caption, 8), 41],
        Border: [0, 0, 0], A: { Type: 'Action', S: 'URI', URI: PDFString.of(link) },
      });
      item.node.addAnnot(pdf.context.register(annotation));
    }
    item.drawText(number, { x: width - margin - body.widthOfTextAtSize(number, 8), y: 31, size: 8, font: body, color: ink });
  }
  return Buffer.from(await pdf.save({ useObjectStreams: false }));
}

function approximateGraphicLines(value, columns, count) {
  const lines = wrapText(label(value, 1000), (part) => [...part].reduce((sum, char) => sum + (/[MW@%₱]/.test(char) ? 1.45 : /[il\s.,]/.test(char) ? 0.52 : 1), 0) <= columns);
  if (lines.length > count) throw new Error('Marketing text could not fit the card. Use a shorter approved label.');
  return lines;
}

function graphicText(lines, { x, y, step, size, color, font = 'Arial,sans-serif', weight = 400 }) {
  return `<text x="${x}" y="${y}" font-family="${font}" font-size="${size}" font-weight="${weight}" fill="${color}">${lines.map((line, index) => `<tspan x="${x}" dy="${index === 0 ? 0 : step}">${escapeMarkup(line)}</tspan>`).join('')}</text>`;
}

async function textLayer(value, { font, size, color, height, width, left, top, maximum }) {
  const full = label(value, 40001);
  if (!full) return null;
  if (full.length > maximum) throw new Error('Marketing text could not fit the card. Use a shorter approved heading or summary.');
  const options = {
    text: `<span foreground="${color}">${escapeMarkup(full)}</span>`,
    font: `${font} ${size}`, width, rgba: true, wrap: 'word-char', spacing: 2,
  };
  let result = await sharp({ text: options }).png().toBuffer({ resolveWithObject: true });
  if (result.info.height > height || result.info.width > width) {
    result = await sharp({ text: { ...options, height } }).png().toBuffer({ resolveWithObject: true });
  }
  if (result.info.height > height || result.info.width > width) throw new Error('Marketing text could not fit the card. Shorten the approved heading or summary.');
  return { input: result.data, top, left };
}

async function sharingGraphic(services, asset, link) {
  const width = 1200;
  const height = 630;
  const picture = await localImage(services, asset.image, { width: 405, height: 425, fit: 'inside' });
  const logo = await logoImage(services, 96);
  const textWidth = picture ? 576 : 1006;
  const [title, summary] = await Promise.all([
    textLayer(asset.title, { font: 'Georgia Bold', size: 49, color: palette.ink, width: textWidth, height: 183, left: 95, top: 209, maximum: 250 }),
    textLayer(asset.tagline, { font: 'Arial', size: 23, color: palette.quiet, width: textWidth, height: 107, left: 95, top: 402, maximum: 265 }),
  ]);
  const composition = `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
  <rect width="1200" height="630" fill="${palette.navy}"/><path d="M850 0H1200V630H650Z" fill="${palette.accent}" opacity=".51"/><rect x="53" y="53" width="1094" height="524" rx="4" fill="${palette.paper}"/>
  <rect x="53" y="53" width="10" height="524" fill="${palette.gold}"/><path d="M95 135h1010M95 520h1010" fill="none" stroke="${palette.gold}"/>
  ${graphicText(approximateGraphicLines(asset.company, 70, 1), { x: logo ? 175 : 95, y: 107, step: 0, size: 21, color: palette.navy, weight: 700 })}
  ${graphicText(approximateGraphicLines(asset.formatLabel, 60, 1), { x: 95, y: 180, step: 0, size: 19, color: palette.accent, weight: 700 })}
  ${graphicText(link ? approximateGraphicLines(new URL(link).hostname, 65, 1) : [], { x: 95, y: 552, step: 0, size: 17, color: palette.quiet })}</svg>`;
  const layers = [{ input: Buffer.from(composition) }];
  if (logo) {
    const normalized = await sharp(logo.data).resize({ width: 63, height: 47, fit: 'inside' }).toBuffer({ resolveWithObject: true });
    layers.push({ input: normalized.data, top: Math.round(100 - normalized.info.height / 2), left: 95 });
  }
  if (picture) layers.push({ input: picture.data, top: Math.round(330 - picture.info.height / 2), left: Math.round(905 - picture.info.width / 2) });
  if (title) layers.push(title);
  if (summary) layers.push(summary);
  return sharp({ create: { width, height, channels: 4, background: palette.navy } }).composite(layers).png().toBuffer();
}

async function brandedQr(services, company, link) {
  const target = httpsUrl(link);
  if (target.href.length > 1400) throw new Error('Use a shorter destination for a scannable QR code.');
  const qr = await QRCode.toBuffer(target.href, { type: 'png', errorCorrectionLevel: 'Q', scale: 6, margin: 4, color: { dark: palette.navy, light: '#ffffff' } });
  const { width: square } = await sharp(qr).metadata();
  const width = Math.max(480, square + 72);
  const height = square + 220;
  const logo = await logoImage(services, 56);
  const svg = `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg"><rect width="${width}" height="${height}" fill="#fff"/>
  <path d="M0 0h${width}v9H0Z" fill="${palette.accent}"/><path d="M36 ${height - 56}h${width - 72}" stroke="${palette.gold}"/>
  ${graphicText(approximateGraphicLines(company, 34, 2), { x: logo ? 102 : 36, y: 51, step: 25, size: 21, color: palette.navy, weight: 700 })}
  ${graphicText(approximateGraphicLines(target.hostname, 46, 1), { x: 36, y: height - 24, step: 0, size: 18, color: palette.quiet })}</svg>`;
  const layers = [{ input: Buffer.from(svg) }, { input: qr, top: 104, left: Math.round((width - square) / 2) }];
  if (logo) layers.push({ input: logo.data, top: 26, left: 33 });
  return sharp({ create: { width, height, channels: 4, background: 'white' } }).composite(layers).png().toBuffer();
}

export async function marketingAsset({ root, media, content, kind, slug, url, origin, format = 'html' }) {
  if (slug && (typeof slug !== 'string' || slug.length > 100 || !safeSlug.test(slug))) throw new Error('Invalid approved content slug.');
  const site = origin ? httpsUrl(origin) : null;
  if (site && (site.pathname !== '/' || site.search || site.hash)) throw new Error('Set a website origin without a path, query or fragment.');
  const services = { root, media };
  if (kind === 'qr') {
    const company = content?.settings?.siteName;
    if (!company) throw new Error('An approved company name is required.');
    const link = url ? httpsUrl(url).href : site?.href;
    if (!link) throw new Error('Enter a QR destination or configure the approved website origin.');
    return { data: await brandedQr(services, company, link), type: 'image/png', filename: 'mln-qr-code.png' };
  }
  if (!documentKinds.has(kind) && !['social', 'announcement'].includes(kind)) throw new Error('Select an available marketing asset.');
  const item = forExport(content, kind, slug);
  const pathname = kind === 'profile' ? '/about/' : !slug ? '/' : `/${kind === 'announcement' ? 'bulletin' : 'products'}/${slug}/`;
  const link = site ? new URL(pathname, site).href : undefined;
  if (!documentKinds.has(kind)) {
    return { data: await sharingGraphic(services, item, link), type: 'image/png', filename: `${item.filename}.png` };
  }
  if (format === 'pdf') return { data: await documentPdf(services, item, link), type: 'application/pdf', filename: `${item.filename}.pdf` };
  if (format !== 'html') throw new Error('Choose PDF or print-ready HTML for a document.');
  return { data: await documentHtml(services, item, link), type: 'text/html; charset=utf-8', filename: `${item.filename}.html` };
}
