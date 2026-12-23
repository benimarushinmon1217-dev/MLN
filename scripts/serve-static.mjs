import { createServer } from "node:http";
import { once } from "node:events";
import { Writable } from "node:stream";
import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { join, resolve } from "node:path";
import { createBrotliCompress, createGzip } from "node:zlib";
import serveHandler from "serve-handler";

export const exportDirectory = fileURLToPath(new URL("../out/", import.meta.url));

function negotiatedEncoding(header) {
  const qualities = new Map();
  for (const part of (header ?? "").split(",")) {
    const [name, parameter] = part.trim().toLowerCase().split(";", 2);
    const quality = parameter ? Number(/^\s*q\s*=\s*(0(?:\.\d+)?|1(?:\.0+)?)\s*$/.exec(parameter)?.[1] ?? 0) : 1;
    qualities.set(name, quality);
  }
  if ((qualities.get("br") ?? 0) > 0) return "br";
  if ((qualities.get("gzip") ?? 0) > 0) return "gzip";
  return undefined;
}

function enableStaticCompression(request, response, eligible) {
  if (!eligible || request.method !== "GET" || request.headers.range) return;
  const encoding = negotiatedEncoding(request.headers["accept-encoding"]);
  if (!encoding) return;

  const writeHead = response.writeHead.bind(response);
  const write = response.write.bind(response);
  const end = response.end.bind(response);
  response.writeHead = (statusCode, statusMessage, suppliedHeaders) => {
    let headers = suppliedHeaders;
    if (statusMessage && typeof statusMessage === "object") headers = statusMessage;
    if (statusCode >= 200 && statusCode !== 204 && statusCode !== 304) {
      const existingVary = headers?.Vary ?? headers?.vary ?? response.getHeader("Vary");
      const vary = new Set(String(existingVary ?? "").split(",").map((value) => value.trim()).filter(Boolean));
      vary.add("Accept-Encoding");
      if (headers && !Array.isArray(headers)) {
        for (const key of Object.keys(headers)) if (key.toLowerCase() === "content-length") delete headers[key];
        headers["Content-Encoding"] = encoding;
        headers.Vary = [...vary].join(", ");
      } else {
        response.removeHeader("Content-Length");
        response.setHeader("Content-Encoding", encoding);
        response.setHeader("Vary", [...vary].join(", "));
      }

      const compressor = encoding === "br" ? createBrotliCompress() : createGzip();
      const output = new Writable({
        write(chunk, chunkEncoding, callback) {
          if (response.destroyed) return callback();
          try { write(chunk, chunkEncoding, callback); } catch (error) { callback(error); }
        },
        final(callback) {
          if (response.destroyed) return callback();
          try { end(callback); } catch (error) { callback(error); }
        },
      });
      compressor.on("error", (error) => response.destroy(error));
      output.on("error", (error) => { if (!response.destroyed) response.destroy(error); });
      compressor.on("drain", () => response.emit("drain"));
      compressor.pipe(output);
      response.on("close", () => {
        if (!response.writableFinished) {
          compressor.destroy();
          output.destroy();
        }
      });
      response.write = (chunk, chunkEncoding, callback) => compressor.write(chunk, chunkEncoding, callback);
      response.end = (chunk, chunkEncoding, callback) => compressor.end(chunk, chunkEncoding, callback);
    }
    if (headers && typeof statusMessage === "string") return writeHead(statusCode, statusMessage, headers);
    return writeHead(statusCode, headers ?? statusMessage);
  };
}

function matchesHeaderRule(pattern, pathname) {
  if (!pattern.includes("*")) return pattern === pathname;
  const expression = pattern.split("*")
    .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join(".*");
  return new RegExp(`^${expression}$`).test(pathname);
}

function parseHeaders(text) {
  const rules = new Map();
  let values;
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    if (line.startsWith("/")) {
      if (!/^\/(?:[a-zA-Z0-9_.*-]+\/)*[a-zA-Z0-9_.*-]*$/.test(line) || rules.has(line)) {
        throw new Error(`Unsupported local Pages header rule: ${line}`);
      }
      values = new Map();
      rules.set(line, values);
      continue;
    }
    const field = /^\s+([\w-]+): (.+)$/.exec(line);
    if (!field || !values) throw new Error("Invalid local Pages header field.");
    values.set(field[1], field[2]);
  }
  return rules;
}

export async function serveStatic({ directory = exportDirectory, port = 0 } = {}) {
  const rules = parseHeaders(await readFile(join(directory, "_headers"), "utf8"));
  const routes = new Set((await readdir(directory, { recursive: true })).map((name) => name.replaceAll("\\", "/"))
    .filter((name) => name.endsWith("/index.html")).map((name) => "/" + name.slice(0, -"/index.html".length)));
  const server = createServer((request, response) => {
    const { pathname, search } = new URL(request.url, "http://127.0.0.1");
    for (const [pattern, values] of rules) {
      if (!matchesHeaderRule(pattern, pathname)) continue;
      for (const [name, value] of values) {
        const previous = response.getHeader(name);
        response.setHeader(name, previous ? `${previous}, ${value}` : value);
      }
    }
    if (/^\/(?:_headers|_redirects)(?:\/|$)/.test(pathname)) {
      response.writeHead(404).end();
      return;
    }
    if (!["GET", "HEAD"].includes(request.method)) {
      response.writeHead(405, { Allow: "GET, HEAD" }).end();
      return;
    }
    if (routes.has(pathname)) {
      response.writeHead(308, { Location: pathname + "/" + search }).end();
      return;
    }
    enableStaticCompression(
      request,
      response,
      pathname === "/" ||
        routes.has(pathname) ||
        (pathname.endsWith("/") && routes.has(pathname.slice(0, -1))) ||
        /\.(?:html?|css|js|json|svg|txt|xml|webmanifest)$/i.test(pathname),
    );
    serveHandler(request, response, { public: directory, directoryListing: false, cleanUrls: true })
      .catch(() => { if (!response.headersSent) response.writeHead(500); response.end(); });
  });
  server.listen(port, "127.0.0.1");
  await once(server, "listening");
  return {
    origin: `http://127.0.0.1:${server.address().port}`,
    close: () => new Promise((resolveClose, reject) => {
      server.close((error) => error ? reject(error) : resolveClose());
      server.closeAllConnections();
    }),
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const port = Number(process.argv[2] ?? "4173");
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Pass a TCP port between 1 and 65535.");
  const site = await serveStatic({ port });
  console.log(`Static preview with Pages headers at ${site.origin}`);
}
