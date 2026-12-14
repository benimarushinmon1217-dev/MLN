import { createCipheriv, createDecipheriv, createHash, randomBytes, scrypt } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { lstat, open } from "node:fs/promises";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { promisify } from "node:util";
import { createGunzip, createGzip } from "node:zlib";

const deriveKey = promisify(scrypt);
const magic = Buffer.from("MLN-ATLAS-AES256-GCM-1\n");
const saltBytes = 32;
const ivBytes = 12;
const tagBytes = 16;
const envelopeBytes = magic.length + saltBytes + ivBytes;
const blockSize = 512;
const emptyBlock = Buffer.alloc(blockSize);
const manifestName = "atlas-manifest.json";
const manifestLimit = 16 * 1024 * 1024;
const archiveLimit = 8 * 1024 * 1024 * 1024;
const fileLimit = 30_000;
const secretPattern = /-----BEGIN (?:(?:RSA |EC |DSA |OPENSSH |ENCRYPTED )?PRIVATE KEY|PGP PRIVATE KEY BLOCK)-----|(?:gh[pousr]_[A-Za-z\d]{30,}|github_pat_[A-Za-z\d_]{30,}|sb_secret_[A-Za-z\d_-]{25,}|AKIA[A-Z\d]{16}|sk-(?:proj-)?[A-Za-z\d_-]{32,})/u;
const textExtension = /(?:\.(?:css|html?|jsonc?|[cm]?js|[cm]?ts|jsx|tsx|md|mdx|toml|ya?ml|ini|conf|ps1|cmd|bat|sh|svg|sql|txt|xml|csv)$|(?:^|\/)\.env\.example$)/iu;

export function archivePath(name) {
  if (typeof name !== "string" || Buffer.byteLength(name) > 255) {
    throw new Error("Archive path is too long or invalid.");
  }
  const segments = name.split("/");
  if (!segments.length || segments.length > 32 || segments.some((part) =>
    !part || part === "." || part === ".." || /[\p{Cc}<>:"\\|?*]/u.test(part) ||
    /[. ]$/u.test(part) || /^(?:CON|PRN|AUX|NUL|(?:COM|LPT)[0-9¹²³])(?:\.|$)/iu.test(part)
  )) {
    throw new Error("Archive path is unsafe.");
  }
  return name;
}

export function readPassword(password, { create = false } = {}) {
  if (typeof password !== "string" || !password || (create && password.length < 12) ||
      Buffer.byteLength(password) > 1024) {
    throw new Error(create ? "Use a backup passphrase of at least 12 characters." : "Enter the backup passphrase.");
  }
  return password;
}

function octal(value, width) {
  return value.toString(8).padStart(width - 1, "0") + "\0";
}

function checksum(header) {
  let value = 0;
  for (let index = 0; index < header.length; index++) {
    value += index >= 148 && index < 156 ? 32 : header[index];
  }
  return value;
}

// The archive uses the regular-file subset of the standard USTAR format.
function tarHeader(name, bytes, executable) {
  archivePath(name);
  const header = Buffer.alloc(blockSize);
  let remainder = name;
  if (Buffer.byteLength(name) > 100) {
    const segments = name.split("/");
    remainder = segments.pop();
    while (segments.length > 1 &&
        Buffer.byteLength(`${segments.at(-1)}/${remainder}`) <= 100) {
      remainder = `${segments.pop()}/${remainder}`;
    }
    const prefix = segments.join("/");
    if (!prefix || Buffer.byteLength(prefix) > 155 || Buffer.byteLength(remainder) > 100) {
      throw new Error("Archive path exceeds USTAR limits.");
    }
    header.write(prefix, 345, 155);
  }
  header.write(remainder, 0, 100);
  header.write(octal(executable ? 0o700 : 0o600, 8), 100);
  header.write(octal(0, 8), 108);
  header.write(octal(0, 8), 116);
  header.write(octal(bytes, 12), 124);
  header.write(octal(0, 12), 136);
  header.write("0", 156);
  header.write("ustar\0" + "00", 257);
  header.write(checksum(header).toString(8).padStart(6, "0") + "\0 ", 148);
  return header;
}

function readNumber(header, start, end) {
  const value = header.toString("ascii", start, end).replace(/\0/g, "").trim();
  if (!/^[0-7]+$/u.test(value)) throw new Error("Invalid archive header.");
  return Number.parseInt(value, 8);
}

function readName(block, start, end) {
  const field = block.subarray(start, end);
  const zero = field.indexOf(0);
  const name = new TextDecoder("utf-8", { fatal: true }).decode(zero < 0 ? field : field.subarray(0, zero));
  return name;
}

function parseHeader(block) {
  if (block.toString("ascii", 257, 265) !== "ustar\0" + "00" ||
      block[156] !== 48 || readNumber(block, 148, 156) !== checksum(block)) {
    throw new Error("Archive contains an invalid or unsupported entry.");
  }
  const prefix = readName(block, 345, 500);
  const base = readName(block, 0, 100);
  const name = archivePath(prefix ? `${prefix}/${base}` : base);
  const bytes = readNumber(block, 124, 136);
  if (bytes > archiveLimit) throw new Error("Archive entry exceeds the size limit.");
  return { name, bytes, executable: Boolean(readNumber(block, 100, 108) & 0o111) };
}

function convertCipher(cipher, envelope) {
  let started = false;
  return new Transform({
    transform(chunk, _encoding, callback) {
      try {
        if (!started) this.push(envelope);
        started = true;
        callback(null, cipher.update(chunk));
      } catch (error) {
        callback(error);
      }
    },
    flush(callback) {
      try {
        this.push(cipher.final());
        callback(null, cipher.getAuthTag());
      } catch (error) {
        callback(error);
      }
    },
  });
}

async function keyFor(password, salt) {
  return deriveKey(password, salt, 32, { N: 65536, r: 8, p: 1, maxmem: 96 * 1024 * 1024 });
}

function updateSize(current, size) {
  const total = current + size;
  if (total > archiveLimit) throw new Error("Archive exceeds the 8 GiB uncompressed safety limit.");
  return total;
}

async function* encode(entries, metadata) {
  const manifest = { schema: 1, ...metadata, files: [] };
  let total = 0;
  if (entries.length > fileLimit) throw new Error("Archive has more than 30,000 files.");
  for (const { name, source, inspect } of entries) {
    const info = await lstat(source);
    if (!info.isFile() || info.isSymbolicLink()) throw new Error("Only regular source files can be archived.");
    const size = info.size;
    total = updateSize(total, size);
    const digest = createHash("sha256");
    const executable = Boolean(info.mode & 0o111);
    let received = 0;
    let previousText = "";
    yield tarHeader(name, size, executable);
    for await (const chunk of createReadStream(source)) {
      received += chunk.length;
      if (received > size) throw new Error("A source file changed during backup. Retry after edits finish.");
      digest.update(chunk);
      if (inspect && textExtension.test(name)) {
        const text = previousText + chunk.toString("utf8");
        if (secretPattern.test(text)) {
          throw new Error(`A potential credential was detected in ${name}. Remove it from the source before packaging.`);
        }
        previousText = text.slice(-1024);
      }
      yield chunk;
    }
    const after = await lstat(source);
    if (received !== size || after.size !== size || after.mtimeMs !== info.mtimeMs || after.ino !== info.ino) {
      throw new Error("A source file changed during backup. Retry after edits finish.");
    }
    if (size % blockSize) yield emptyBlock.subarray(0, blockSize - size % blockSize);
    manifest.files.push({ name, size, sha256: digest.digest("hex") });
  }
  const json = Buffer.from(JSON.stringify(manifest, null, 2) + "\n");
  if (json.length > manifestLimit) throw new Error("Archive manifest exceeds the maximum size.");
  updateSize(total, json.length);
  yield tarHeader(manifestName, json.length, false);
  yield json;
  if (json.length % blockSize) yield emptyBlock.subarray(0, blockSize - json.length % blockSize);
  yield emptyBlock;
  yield emptyBlock;
}

export async function writeArchive(filename, entries, metadata, password) {
  const transforms = [createGzip({ level: 4 })];
  if (metadata.kind === "backup") {
    const salt = randomBytes(saltBytes);
    const iv = randomBytes(ivBytes);
    const envelope = Buffer.concat([magic, salt, iv]);
    const key = await keyFor(readPassword(password, { create: true }), salt);
    try {
      const cipher = createCipheriv("aes-256-gcm", key, iv, { authTagLength: tagBytes });
      cipher.setAAD(envelope);
      transforms.push(convertCipher(cipher, envelope));
    } finally {
      key.fill(0);
    }
  }
  await pipeline(Readable.from(encode(entries, metadata)), ...transforms,
    createWriteStream(filename, { flags: "wx", mode: 0o600 }));
}

async function decode(source, kind, openEntry) {
  const chunks = source[Symbol.asyncIterator]();
  const observed = new Map();
  const pathKeys = new Set();
  let pending = emptyBlock.subarray(0, 0);
  let total = 0;
  let manifest;

  async function consume(bytes, take) {
    while (bytes > 0) {
      if (!pending.length) {
        const next = await chunks.next();
        if (next.done) throw new Error("Archive is incomplete.");
        pending = next.value;
      }
      const size = Math.min(bytes, pending.length);
      await take(pending.subarray(0, size));
      pending = pending.subarray(size);
      bytes -= size;
    }
  }

  async function block() {
    const fragments = [];
    await consume(blockSize, (part) => fragments.push(part));
    return Buffer.concat(fragments, blockSize);
  }

  for (let header = await block(); !header.equals(emptyBlock); header = await block()) {
    const { name, bytes, executable } = parseHeader(header);
    const pathKey = name.normalize("NFC").toLowerCase();
    if (manifest || pathKeys.has(pathKey) || pathKeys.size > fileLimit) {
      throw new Error("Archive has duplicate, extra, or misplaced entries.");
    }
    pathKeys.add(pathKey);
    total = updateSize(total, bytes);
    if (name === manifestName) {
      if (bytes > manifestLimit) throw new Error("Archive manifest exceeds the maximum size.");
      const parts = [];
      await consume(bytes, (part) => parts.push(part));
      manifest = JSON.parse(Buffer.concat(parts, bytes).toString("utf8"));
    } else {
      if (!name.startsWith("workspace/") && (kind !== "backup" ||
          (!name.startsWith("private/") && !/^history\/\d{4}\.bundle$/u.test(name)))) {
        throw new Error("Archive entry is outside its permitted area.");
      }
      const output = await openEntry?.(name, executable);
      const digest = createHash("sha256");
      try {
        await consume(bytes, async (part) => {
          digest.update(part);
          if (output) {
            const { bytesWritten } = await output.write(part);
            if (bytesWritten !== part.length) throw new Error("Could not write a complete recovery file.");
          }
        });
      } finally {
        await output?.close();
      }
      observed.set(name, { size: bytes, sha256: digest.digest("hex") });
    }
    await consume((blockSize - bytes % blockSize) % blockSize, (part) => {
      if (part.some((byte) => byte !== 0)) throw new Error("Archive padding is invalid.");
    });
  }
  if (!(await block()).equals(emptyBlock) || pending.length || !(await chunks.next()).done) {
    throw new Error("Archive has data after its final record.");
  }
  if (manifest?.schema !== 1 || manifest.kind !== kind || !Array.isArray(manifest.files) ||
      manifest.files.length !== observed.size) throw new Error("Archive manifest is invalid or incomplete.");
  for (const file of manifest.files) {
    const found = observed.get(file?.name);
    if (!found || file.size !== found.size || file.sha256 !== found.sha256) {
      throw new Error("Archive manifest does not match its files.");
    }
    observed.delete(file.name);
  }
  return manifest;
}

export async function readArchive(filename, kind, password, openEntry) {
  const file = await open(filename, "r");
  try {
    const info = await file.stat();
    if (!info.isFile() || info.size > archiveLimit + 64 * 1024 * 1024) {
      throw new Error("Archive size is invalid.");
    }
    let start = 0;
    let end = info.size - 1;
    const transforms = [];
    if (kind === "backup") {
      const passphrase = readPassword(password);
      const envelope = Buffer.alloc(envelopeBytes);
      const tag = Buffer.alloc(tagBytes);
      if (info.size < envelopeBytes + tagBytes + 1 ||
          (await file.read(envelope, 0, envelope.length, 0)).bytesRead !== envelope.length ||
          !envelope.subarray(0, magic.length).equals(magic) ||
          (await file.read(tag, 0, tag.length, info.size - tagBytes)).bytesRead !== tag.length) {
        throw new Error("Encrypted archive header is invalid.");
      }
      const key = await keyFor(passphrase, envelope.subarray(magic.length, magic.length + saltBytes));
      try {
        const decipher = createDecipheriv("aes-256-gcm", key, envelope.subarray(magic.length + saltBytes),
          { authTagLength: tagBytes });
        decipher.setAAD(envelope);
        decipher.setAuthTag(tag);
        transforms.push(decipher);
      } finally {
        key.fill(0);
      }
      start = envelope.length;
      end -= tagBytes;
    }
    transforms.push(createGunzip());
    let manifest;
    try {
      await pipeline(file.createReadStream({ start, end, autoClose: false }), ...transforms, async (stream) => {
        manifest = await decode(stream, kind, openEntry);
      });
    } catch (error) {
      if (kind === "backup" && (
        /^Z_/u.test(error.code ?? "") || /authenticate|unsupported state/iu.test(error.message)
      )) {
        throw new Error("Backup authentication failed. Check the passphrase and archive integrity.");
      }
      throw error;
    }
    return manifest;
  } finally {
    await file.close();
  }
}
