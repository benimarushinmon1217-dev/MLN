export type CmsContentInput = {
  title: string;
  slug: string;
  summary: string;
  body: string;
  altText?: string;
};

export function validateCmsContent(input: unknown): string[] {
  const errors: string[] = [];
  if (!input || typeof input !== "object" || Array.isArray(input)) return ["Content must be an object."];
  const record = input as Partial<CmsContentInput>;
  if (typeof record.title !== "string" || !record.title.trim() || record.title.length > 160) errors.push("Title is required and must be at most 160 characters.");
  if (typeof record.slug !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(record.slug) || record.slug.length > 100) errors.push("Slug must use lowercase letters, numbers, and single hyphens.");
  if (typeof record.summary !== "string" || !record.summary.trim() || record.summary.length > 500) errors.push("Summary is required and must be at most 500 characters.");
  if (typeof record.body !== "string" || !record.body.trim() || record.body.length > 50000) errors.push("Body is required and must be at most 50,000 characters.");
  if (record.altText !== undefined && (typeof record.altText !== "string" || record.altText.length > 300)) errors.push("Image alt text must be at most 300 characters.");
  return errors;
}
