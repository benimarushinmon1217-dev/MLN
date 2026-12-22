import { videoManifest } from "./video-manifest.mjs";

const maxAssetBytes = 25 * 1024 * 1024;

export function parseByteRange(value, size) {
  const match = /^bytes=(\d*)-(\d*)$/i.exec(value ?? "");
  if (!match || (!match[1] && !match[2])) return null;
  const first = match[1] ? Number(match[1]) : null;
  const last = match[2] ? Number(match[2]) : null;
  if ((first !== null && !Number.isSafeInteger(first)) || (last !== null && !Number.isSafeInteger(last))) return null;
  if (!Number.isSafeInteger(size) || size <= 0) return false;
  if (first === null) return last > 0 ? { start: Math.max(0, size - last), end: size - 1 } : false;
  if (first >= size || (last !== null && last < first)) return false;
  return { start: first, end: Math.min(last ?? size - 1, size - 1) };
}

function matchesValidator(value, headers) {
  if (!value) return true;
  if (value.startsWith('"')) return value === headers.get("etag");
  if (value.startsWith("W/")) return false;
  return Number.isFinite(Date.parse(value)) && value === headers.get("last-modified");
}

function fullAssetRequest(request, assets) {
  const headers = new Headers(request.headers);
  headers.delete("range");
  headers.delete("if-range");
  headers.set("accept-encoding", "identity");
  return assets.fetch(new Request(request, { headers, redirect: "manual" }));
}

function sliceBody(body, start, length) {
  const reader = body.getReader();
  let skip = start, remaining = length;
  return new ReadableStream({
    async pull(controller) {
      try {
        while (remaining) {
          const { value, done } = await reader.read();
          if (done) throw new Error("Static asset ended before the requested range.");
          const offset = Math.min(skip, value.byteLength);
          skip -= offset;
          const part = value.subarray(offset, offset + remaining);
          if (!part.byteLength) continue;
          remaining -= part.byteLength;
          controller.enqueue(part);
          if (!remaining) { controller.close(); await reader.cancel().catch(() => {}); }
          return;
        }
      } catch (error) { controller.error(error); await reader.cancel().catch(() => {}); }
    },
    cancel(reason) { return reader.cancel(reason); },
  });
}

function r2Headers(object) {
  const headers = new Headers();
  object.writeHttpMetadata?.(headers);
  if (object.httpEtag) headers.set("etag", object.httpEtag);
  else if (object.etag) headers.set("etag", `"${object.etag}"`);
  if (!headers.has("last-modified") && object.uploaded) {
    const uploaded = new Date(object.uploaded);
    if (Number.isFinite(uploaded.getTime())) headers.set("last-modified", uploaded.toUTCString());
  }
  if (!headers.has("content-type")) headers.set("content-type", "video/mp4");
  if (!headers.has("cache-control")) headers.set("cache-control", "public, max-age=60");
  return headers;
}

async function r2RangeResponse(request, bucket, path, selected, size, manifestEntry) {
  const length = selected.end - selected.start + 1;
  let object;
  try {
    object = await bucket.get(path.slice(1), { range: { offset: selected.start, length } });
  } catch {
    return new Response("Ranged video storage unavailable.", { status: 502 });
  }
  if (!object) return new Response("Ranged video asset is missing.", { status: 502 });
  if (!object.body || object.size !== size ||
      (object.customMetadata?.sha256 && object.customMetadata.sha256 !== manifestEntry.sha256)) {
    await object.body?.cancel().catch(() => {});
    return new Response("Ranged video metadata does not match the release manifest.", { status: 502 });
  }

  const responseHeaders = r2Headers(object);
  if (!matchesValidator(request.headers.get("if-range"), responseHeaders)) {
    await object.body.cancel().catch(() => {});
    return null;
  }
  const encoding = responseHeaders.get("content-encoding");
  if (encoding && encoding.toLowerCase() !== "identity") {
    await object.body.cancel().catch(() => {});
    return new Response("Ranged video storage returned an unsupported encoding.", { status: 502 });
  }

  responseHeaders.delete("content-encoding");
  responseHeaders.delete("transfer-encoding");
  responseHeaders.set("accept-ranges", "bytes");
  responseHeaders.set("content-range", `bytes ${selected.start}-${selected.end}/${size}`);
  responseHeaders.set("content-length", String(length));
  return new Response(object.body, { status: 206, headers: responseHeaders });
}

export async function handleVideoRange(request, assets, waitUntil = () => {}, manifest = videoManifest, videoBucket) {
  const path = new URL(request.url).pathname;
  const range = request.headers.get("range");
  if (request.method !== "GET" || !range || !Object.hasOwn(manifest, path)) return assets.fetch(request);

  const size = manifest[path].bytes;
  const selected = parseByteRange(range, size);
  if (selected === null) return fullAssetRequest(request, assets);

  if (videoBucket) {
    if (selected === false) {
      return new Response(null, {
        status: 416,
        headers: {
          "accept-ranges": "bytes",
          "content-range": `bytes */${size}`,
          "content-length": "0",
          "content-type": "video/mp4",
        },
      });
    }
    const ranged = await r2RangeResponse(request, videoBucket, path, selected, size, manifest[path]);
    if (ranged) return ranged;
    return fullAssetRequest(request, assets);
  }

  const full = await fullAssetRequest(request, assets);
  if (full.status !== 200 || !matchesValidator(request.headers.get("if-range"), full.headers)) return full;
  const declared = full.headers.get("content-length");
  const encoding = full.headers.get("content-encoding");
  if (!full.body || !Number.isSafeInteger(size) || size < 1 || size > maxAssetBytes ||
      (declared !== null && (!/^\d+$/.test(declared) || Number(declared) !== size)) ||
      (encoding && encoding.toLowerCase() !== "identity")) {
    await full.body?.cancel();
    return new Response("Static video metadata unavailable.", { status: 502 });
  }
  const responseHeaders = new Headers(full.headers);
  responseHeaders.delete("content-encoding");
  responseHeaders.delete("transfer-encoding");
  responseHeaders.set("accept-ranges", "bytes");
  if (selected === false) {
    await full.body.cancel();
    responseHeaders.set("content-range", `bytes */${size}`);
    responseHeaders.set("content-length", "0");
    return new Response(null, { status: 416, headers: responseHeaders });
  }
  const length = selected.end - selected.start + 1;
  responseHeaders.set("content-range", `bytes ${selected.start}-${selected.end}/${size}`);
  responseHeaders.set("content-length", String(length));
  if (selected.start === 0 && selected.end === size - 1 && declared !== null) {
    return new Response(full.body, { status: 206, headers: responseHeaders });
  }
  let body = sliceBody(full.body, selected.start, length);
  if (typeof globalThis.FixedLengthStream === "function") {
    const fixed = new FixedLengthStream(length);
    waitUntil(body.pipeTo(fixed.writable).catch(() => {}));
    body = fixed.readable;
  }
  return new Response(body, { status: 206, headers: responseHeaders });
}
