export const CMS_MEDIA_POLICY = {
  acceptedMimeTypes: ["image/jpeg", "image/png", "image/webp", "application/pdf"] as const,
  maxBytes: 10 * 1024 * 1024,
  requireSignatureValidation: true,
  requireAltTextForInformativeImages: true,
  storageConfigured: false,
} as const;

export function validateMediaMetadata(file: unknown): string[] {
  const errors: string[] = [];
  if (!file || typeof file !== "object" || Array.isArray(file)) return ["File metadata must be an object."];
  const record = file as { name?: unknown; type?: unknown; size?: unknown };
  if (typeof record.type !== "string" || !(CMS_MEDIA_POLICY.acceptedMimeTypes as readonly string[]).includes(record.type)) errors.push("File type is not allowed.");
  if (typeof record.size !== "number" || !Number.isSafeInteger(record.size) || record.size < 1 || record.size > CMS_MEDIA_POLICY.maxBytes) errors.push("File size must be between 1 byte and 10 MiB.");
  if (typeof record.name !== "string" || !record.name.trim() || record.name.length > 180 || /[\\/\0]/.test(record.name)) errors.push("File name is invalid.");
  return errors;
}
