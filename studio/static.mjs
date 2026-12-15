import { timingSafeEqual } from "node:crypto";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import { regularFile, token } from "./core.mjs";

const types = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".xml": "application/xml; charset=utf-8", ".txt": "text/plain; charset=utf-8",
  ".rsc": "text/x-component", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
  ".webp": "image/webp", ".avif": "image/avif", ".ico": "image/x-icon", ".gif": "image/gif", ".woff": "font/woff",
  ".woff2": "font/woff2", ".mp4": "video/mp4", ".webm": "video/webm", ".pdf": "application/pdf",
};

export function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const left = Buffer.from(a, "utf8");
  const right = Buffer.from(b, "utf8");
  return left.length === right.length && timingSafeEqual(left, right);
}

export function hasCookie(request, name, value) {
  const expected = `${name}=${value}`;
  return (request.headers.cookie ?? "").split(";").some((part) => safeEqual(part.trim(), expected));
}

export function boundHost(request, server) {
  return request.headers.host === `127.0.0.1:${server.address()?.port}`;
}

export function listen(server, port = 0) {
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => {
      server.removeListener("error", reject);
      resolve(`http://127.0.0.1:${server.address().port}`);
    });
  });
}

function fileRange(value, size) {
  if (!value) return null;
  const match = /^bytes=(\d*)-(\d*)$/.exec(value);
  if (!match || (!match[1] && !match[2]) || size === 0) return false;
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
  return Number.isSafeInteger(start) && Number.isSafeInteger(end) && start < size && start <= end ? { start, end } : false;
}

export async function serveFile(request, response, file, status = 200, contentType, extra = {}) {
  const { size } = await stat(file);
  const range = status === 200 ? fileRange(request.headers.range, size) : null;
  if (range === false) {
    response.writeHead(416, { "Content-Range": `bytes */${size}` }).end();
    return;
  }
  response.writeHead(range ? 206 : status, {
    "Content-Type": contentType || types[path.extname(file)] || "application/octet-stream",
    "Content-Length": range ? range.end - range.start + 1 : size,
    "Accept-Ranges": "bytes",
    ...(range ? { "Content-Range": `bytes ${range.start}-${range.end}/${size}` } : {}),
    ...extra,
  });
  if (request.method === "HEAD") return response.end();
  const stream = createReadStream(file, range ?? undefined);
  response.on("close", () => stream.destroy());
  stream.on("error", () => response.destroy());
  stream.pipe(response);
}

export async function serveDirectory(directory, { port = 0, privatePreview = false } = {}) {
  const key = token();
  const grants = new Map();
  const name = `atlas-preview-${key.slice(0, 10)}`;
  const server = createServer(async (request, response) => {
    response.setHeader("X-Content-Type-Options", "nosniff");
    if (privatePreview) {
      response.setHeader("Cache-Control", "no-store");
      response.setHeader("Referrer-Policy", "no-referrer");
      response.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
    }
    if (!boundHost(request, server) || !["GET", "HEAD"].includes(request.method)) {
      return response.writeHead(403).end();
    }
    try {
      const url = new URL(request.url, "http://127.0.0.1");
      if (url.origin !== "http://127.0.0.1") return response.writeHead(403).end();
      if (privatePreview && url.pathname === "/__atlas_open") {
        const grant = url.searchParams.get("grant");
        const target = grants.get(grant);
        grants.delete(grant);
        if (!target || target.expires < Date.now() || request.method !== "GET") return response.writeHead(403).end();
        return response.writeHead(303, { Location: target.pathname,
          "Set-Cookie": `${name}=${key}; HttpOnly; Path=/; SameSite=Strict; Max-Age=3600` }).end();
      }
      if (privatePreview && !hasCookie(request, name, key)) return response.writeHead(401).end("Open the preview from MLN Content Studio.");
      const pathname = decodeURIComponent(url.pathname);
      if (pathname.length > 2048 || /[\\\x00-\x1f]/.test(pathname) || pathname.split("/").some((part) => part.startsWith("."))) {
        return response.writeHead(404).end();
      }
      const candidate = pathname.endsWith("/") ? `${pathname}index.html` : pathname;
      let file;
      try { file = await regularFile(directory, `.${candidate}`); } catch (error) {
        if (error.code !== "ENOENT" && error.status !== 400) throw error;
      }
      if (file) return await serveFile(request, response, file);
      if (!pathname.endsWith("/")) {
        const found = await regularFile(directory, `.${pathname}/index.html`).then(() => true, () => false);
        if (found) return response.writeHead(308, { Location: `${url.pathname}/${url.search}` }).end();
      }
      const notFound = await regularFile(directory, "404.html").catch(() => null);
      if (notFound) return await serveFile(request, response, notFound, 404);
      response.writeHead(404).end();
    } catch {
      if (!response.headersSent) response.writeHead(400).end("Invalid preview request.");
      else response.destroy();
    }
  });
  const origin = await listen(server, port);
  return {
    origin,
    open(pathname = "/") {
      if (!privatePreview) return new URL(pathname, origin).href;
      if (!/^\/(?!\/)[a-z0-9_./-]*$/i.test(pathname) || pathname.split("/").includes("..")) throw new Error("Invalid preview route.");
      for (const [code, grant] of grants) if (grant.expires < Date.now()) grants.delete(code);
      if (grants.size >= 30) grants.delete(grants.keys().next().value);
      const code = token();
      grants.set(code, { pathname, expires: Date.now() + 60_000 });
      return `${origin}/__atlas_open?grant=${code}`;
    },
    close: () => new Promise((resolve) => {
      server.close(resolve);
      server.closeAllConnections();
    }),
  };
}
