import { randomUUID } from "node:crypto";
import { can, type CmsRole } from "./permissions";
import { validateMediaMetadata } from "./media-policy";
import { matchesSignature } from "./file-signature";
import { requestIsSameOrigin } from "@/lib/site-origin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const bucket = "mln-public-content";
const acceptedExtensions: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" };

export async function uploadCmsMedia(request: Request, userId: string, role: CmsRole): Promise<Response> {
  const headers = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
  if (!can(role, "media:manage")) return Response.json({ error: "Forbidden" }, { status: 403, headers });
  if (!requestIsSameOrigin(request)) return Response.json({ error: "Request origin is not allowed." }, { status: 403, headers });
  if (Number(request.headers.get("content-length") ?? 0) > 11_000_000) return Response.json({ error: "File is larger than 10 MiB." }, { status: 413, headers });

  let boundedRequest: Request;
  try {
    const reader = request.body?.getReader();
    if (!reader) return Response.json({ error: "Choose a valid file and try again." }, { status: 400, headers });
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > 11_000_000) { await reader.cancel(); return Response.json({ error: "Upload request is too large." }, { status: 413, headers }); }
      chunks.push(value);
    }
    const body = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.byteLength; }
    boundedRequest = new Request(request.url, { method: "POST", headers: request.headers, body });
  } catch { return Response.json({ error: "Upload request is invalid." }, { status: 400, headers }); }
  let form: FormData;
  try { form = await boundedRequest.formData(); } catch { return Response.json({ error: "Choose a valid file and try again." }, { status: 400, headers }); }
  const file = form.get("file");
  if (!(file instanceof File)) return Response.json({ error: "Choose a file to upload." }, { status: 400, headers });
  const metadata = { name: file.name, type: file.type, size: file.size };
  const errors = validateMediaMetadata(metadata);
  if (errors.length || !(file.type in acceptedExtensions)) return Response.json({ error: errors[0] ?? "File type is not allowed." }, { status: 400, headers });
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!matchesSignature(file.type, bytes)) return Response.json({ error: "The file contents do not match the selected file type." }, { status: 400, headers });

  const client = await createSupabaseServerClient();
  const storageAdmin = createSupabaseAdminClient();
  if (!client || !storageAdmin) return Response.json({ error: "CMS storage is not configured." }, { status: 503, headers });
  const extension = acceptedExtensions[file.type];
  const storagePath = `${userId}/${randomUUID()}.${extension}`;
  const { error: uploadError } = await storageAdmin.storage.from(bucket).upload(storagePath, bytes, { contentType: file.type, cacheControl: "3600", upsert: false });
  if (uploadError) return Response.json({ error: "File could not be stored." }, { status: 503, headers });

  const altText = stringField(form, "altText", 300);
  const caption = stringField(form, "caption", 500);
  const rightsNote = stringField(form, "rightsNote", 500);
  if (altText === null || caption === null || rightsNote === null) {
    await storageAdmin.storage.from(bucket).remove([storagePath]);
    return Response.json({ error: "Media details are too long." }, { status: 400, headers });
  }
  if (file.type.startsWith("image/") && !altText.trim()) {
    await storageAdmin.storage.from(bucket).remove([storagePath]);
    return Response.json({ error: "Add alt text for this image." }, { status: 400, headers });
  }

  const { data, error } = await client.from("cms_media_assets").insert({
    storage_path: storagePath, original_name: sanitizeFileName(file.name), mime_type: file.type,
    byte_size: bytes.byteLength, alt_text: altText, caption, rights_note: rightsNote,
    uploaded_by: userId, status: "draft",
  }).select("id,original_name,mime_type,byte_size,alt_text,caption,rights_note,status,created_at").single();
  if (error || !data) {
    await storageAdmin.storage.from(bucket).remove([storagePath]);
    return Response.json({ error: "Media record could not be saved." }, { status: 503, headers });
  }
  return Response.json({ media: data }, { status: 201, headers });
}

function stringField(form: FormData, key: string, max: number): string | null { const value = form.get(key); return typeof value === "string" && value.length <= max ? value.trim() : null; }
function sanitizeFileName(value: string): string { return value.normalize("NFKC").replace(/[^\p{L}\p{N}._ -]/gu, "_").slice(0, 180) || "upload"; }
