import assert from "node:assert/strict";
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { isAbsolute, join, resolve } from "node:path";
import { PDFDocument, StandardFonts } from "pdf-lib";

const target = process.argv[2];
assert.ok(target && isAbsolute(target) && !existsSync(target), "Use a new absolute path for the isolated fixture snapshot.");
assert.notEqual(resolve(target), process.cwd());
mkdirSync(target, { recursive: true });

for (const path of ["src", "public", "scripts", "package.json", "package-lock.json", "next.config.ts", "tsconfig.json", "next-env.d.ts"]) {
  if (existsSync(path)) cpSync(path, join(target, path), { recursive: true, errorOnExist: true });
}
const approvedPath = join(target, "src", "content", "approved.json");
const approved = JSON.parse(readFileSync(approvedPath, "utf8"));
const product = approved.products.find(({ id }) => id === "product-voltshield");
assert.ok(product?.variants?.some(({ id }) => id === "60-uf"));
approved.resources.push({
  id: "qa-file", slug: "qa-public-file", title: "QA file", description: "Isolated resource verification fixture.",
  category: "Test manuals", revision: "v1", file: "/downloads/silva-test-file.pdf", productIds: [product.id],
});
approved.bulletins.push({
  id: "qa-bulletin", slug: "qa-bulletin", title: "QA bulletin", category: "Verification", publicationDate: "2026-01-01",
  shortDescription: "Isolated fixture & publication tests.", image: product.image, featured: true, isDemo: false,
  publication: "published", productIds: [product.id], resourceIds: ["qa-file"],
});
approved.bulletins.push({
  id: "qa-draft", slug: "qa-draft", title: "QA draft", category: "Verification", publicationDate: "2026-01-01",
  shortDescription: "Sample exclusion fixture.", image: null, featured: false, isDemo: true,
});
approved.settings.silva = {
  resources: [{ id: "qa-technical-print", title: "QA technical print", category: "Technical print", revision: "v1",
    description: "Isolated print preview fixture.", kind: "family-brochure", publication: "published", productIds: [product.id] }],
  channels: [{ id: "test-email", label: "Test email", kind: "email", value: "silva@example.invalid", verified: true }],
  selectionRules: [{ id: "qa-rule", label: "QA rule", explanation: "QA deterministic criteria", publication: "published", selectionIds: [`${product.id}~60-uf`] }],
};
writeFileSync(approvedPath, JSON.stringify(approved, null, 2));

const pdf = await PDFDocument.create();
const page = pdf.addPage([420, 595]);
const font = await pdf.embedFont(StandardFonts.Helvetica);
page.drawText("Isolated SILVA fixture for download testing", { font, size: 13, x: 40, y: 550 });
const bytes = await pdf.save();
const downloadPath = join(target, "public", "downloads");
mkdirSync(downloadPath, { recursive: true });
writeFileSync(join(downloadPath, "silva-test-file.pdf"), bytes, { flag: "wx" });
writeFileSync(join(downloadPath, "silva-test-private.pdf"), bytes, { flag: "wx" });
console.log(`Created the test-only approval snapshot at ${target}.`);
