import { PDFArray, PDFDict, PDFDocument, PDFName, PDFStream } from 'pdf-lib';

const unsafeKeys = new Set([
  'AA', 'AcroForm', 'Collection', 'EF', 'EmbeddedFiles', 'JavaScript', 'JS', 'Launch', 'OpenAction',
  'RichMediaContent', 'RichMediaSettings', 'XFA',
]);
const unsafeTypes = new Set([
  'EmbeddedFile', 'Filespec', 'GoToE', 'GoToR', 'ImportData', 'JavaScript', 'Launch', 'Movie', 'Rendition',
  'RichMedia', 'Screen', 'Sound', 'SubmitForm', 'URI', 'Widget',
]);

function verifyObjects(document) {
  const visited = new WeakSet();
  let count = 0;
  function visit(value, depth = 0) {
    if (depth > 100 || ++count > 100_000) throw new Error('PDF structure exceeds the media library limits.');
    if (!(value instanceof PDFArray || value instanceof PDFDict || value instanceof PDFStream) || visited.has(value)) return;
    visited.add(value);
    if (value instanceof PDFStream) {
      if (value.dict.has(PDFName.of('F'))) throw new Error('PDF uses external stream data.');
      visit(value.dict, depth + 1);
      return;
    }
    if (value instanceof PDFArray) {
      for (const item of value.asArray()) visit(item, depth + 1);
      return;
    }
    for (const [name, child] of value.entries()) {
      const key = name.decodeText();
      const resolved = document.context.lookup(child);
      if (unsafeKeys.has(key) || (key === 'A' && resolved instanceof PDFDict) ||
          (key === 'Annots' && (!(resolved instanceof PDFArray) || resolved.size() > 0)) ||
          (['S', 'Type', 'Subtype'].includes(key) && resolved instanceof PDFName && unsafeTypes.has(resolved.decodeText()))) {
        throw new Error('PDF contains actions, external links, annotations, forms, or attachments. Print it to a flattened PDF and retry.');
      }
      visit(child, depth + 1);
    }
  }
  for (const [, entry] of document.context.enumerateIndirectObjects()) visit(entry);
}

export async function prepareDocument(bytes) {
  if (bytes.length > 12 * 1024 * 1024) throw new Error('PDF uploads are limited to 12 MiB.');
  const text = bytes.toString('latin1');
  if (!/^%PDF-[12]\.\d[\r\n]/.test(text) || !/%%EOF[\t\r\n ]*$/.test(text)) throw new Error('PDF header or end marker is invalid.');
  // These tables can expand substantially during parsing. Require a classic cross-reference table.
  const decodedNames = text.replace(/#([a-f\d]{2})/gi, (_, hex) => String.fromCharCode(Number.parseInt(hex, 16)));
  if (/\/(?:ObjStm|XRef)(?=[\s/<>()\[\]{}%]|$)/.test(decodedNames)) {
    throw new Error('Print the PDF as a flattened document with a classic cross-reference table before uploading.');
  }

  const original = await PDFDocument.load(bytes, { updateMetadata: false, throwOnInvalidObject: true });
  if (original.isEncrypted) throw new Error('Encrypted PDFs are unavailable in the media library.');
  verifyObjects(original);
  const count = original.getPageCount();
  if (count < 1 || count > 60) throw new Error('Upload a PDF containing 1–60 pages.');
  const safe = await PDFDocument.create({ updateMetadata: false });
  const pages = await safe.copyPages(original, original.getPageIndices());
  for (const page of pages) safe.addPage(page);
  const output = Buffer.from(await safe.save({ useObjectStreams: false }));
  const parsed = await PDFDocument.load(output, { updateMetadata: false, throwOnInvalidObject: true });
  verifyObjects(parsed);
  if (parsed.getPageCount() !== count) throw new Error('Document page count changed during verification.');
  return output;
}
