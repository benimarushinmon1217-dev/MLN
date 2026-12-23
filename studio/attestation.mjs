import { createHash, createPublicKey, generateKeyPairSync, sign, verify } from "node:crypto";
import { lstat, mkdir, open, readFile, realpath, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { AtlasError, saveJson, time, token, within } from "./core.mjs";

const ATTESTATION_FILE = "attestation.json";
const KEYS_DIR_NAME = "keys";
const PRIVATE_KEY_FILE = "workstation-ed25519.key.pem";
const PUBLIC_KEY_FILE = "workstation-ed25519.pub.pem";
const ROTATION_HISTORY_FILE = "rotation-history.json";
const MAX_ROTATION_HISTORY = 50;
const ATTESTATION_SCHEMA_VERSION = 1;
const ATTESTATION_ALGORITHM = "ed25519";
const ATTESTATION_SCOPE = "workstation-local";

function normalizeFsPath(p) {
  const resolved = path.resolve(p);
  return process.platform === "win32" ? resolved.toLowerCase() : resolved;
}

function sameFsPath(a, b) {
  return normalizeFsPath(a) === normalizeFsPath(b);
}

export function canonicalJson(value) {
  if (value === null || typeof value === "boolean") return JSON.stringify(value);
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new AtlasError("Non-finite number cannot be canonically serialized.");
    return JSON.stringify(value);
  }
  if (typeof value === "string") return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalJson(item)).join(",")}]`;
  }
  if (typeof value === "object") {
    const keys = Object.keys(value).filter((k) => value[k] !== undefined).sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(value[k])}`).join(",")}}`;
  }
  throw new AtlasError("Unsupported type in canonical JSON serialization.");
}

export function canonicalManifestPayload(manifest) {
  if (!manifest || typeof manifest !== "object") {
    throw new AtlasError("Manifest object is required for attestation.");
  }
  const files = Array.isArray(manifest.files)
    ? manifest.files
      .map((f) => ({ name: String(f.name), bytes: Number(f.bytes), sha256: String(f.sha256) }))
      .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
    : [];
  return {
    schemaVersion: ATTESTATION_SCHEMA_VERSION,
    type: "mln-atlas-release-attestation",
    candidateId: String(manifest.candidateId || ""),
    createdAt: String(manifest.createdAt || ""),
    mode: String(manifest.mode || ""),
    origin: String(manifest.origin || ""),
    ...(manifest.mode === "staging" ? { destination: String(manifest.destination || ""), gitHead: String(manifest.sourceIdentity?.gitHead || "") } : {}),
    approvedContentDigest: String(manifest.approvedContentDigest || ""),
    artifactDigest: String(manifest.artifactDigest || ""),
    files,
  };
}

function sha256Hex(input) {
  return createHash("sha256").update(input).digest("hex");
}

function fingerprintPublicKey(publicKeyPem) {
  const keyObj = createPublicKey(publicKeyPem);
  const der = keyObj.export({ type: "spki", format: "der" });
  const full = sha256Hex(der);
  return { keyId: full.slice(0, 16), publicKeyFingerprint: full, keyObj };
}

export async function assertRegularDirectory(parentDir, childDir, label = "directory") {
  const resolvedParent = await realpath(parentDir);
  const resolvedTarget = path.resolve(childDir);
  if (!within(resolvedParent, resolvedTarget)) {
    throw new AtlasError(`Restricted ${label} escapes its authorized parent directory.`, 409);
  }
  const info = await lstat(resolvedTarget);
  if (info.isSymbolicLink() || !info.isDirectory()) {
    throw new AtlasError(`Restricted ${label} must be a regular directory, not a symbolic link or junction.`, 409);
  }
  const actual = await realpath(resolvedTarget);
  if (!sameFsPath(resolvedTarget, actual) || !within(resolvedParent, actual)) {
    throw new AtlasError(`Restricted ${label} resolves outside its authorized parent directory.`, 409);
  }
  return actual;
}

async function assertRegularFile(parentDir, filePath, label = "file") {
  const resolvedParent = await realpath(parentDir);
  const resolvedTarget = path.resolve(filePath);
  if (!within(resolvedParent, resolvedTarget)) {
    throw new AtlasError(`Restricted ${label} escapes its authorized directory.`, 409);
  }
  const info = await lstat(resolvedTarget);
  if (info.isSymbolicLink() || !info.isFile()) {
    throw new AtlasError(`Restricted ${label} must be a regular file, not a symbolic link.`, 409);
  }
  const actual = await realpath(resolvedTarget);
  if (!sameFsPath(resolvedTarget, actual) || !within(resolvedParent, actual)) {
    throw new AtlasError(`Restricted ${label} resolves outside its authorized directory.`, 409);
  }
  return actual;
}

async function ensureWorkstationKeyPair(prodDir) {
  await mkdir(prodDir, { recursive: true, mode: 0o700 });
  const keysDir = path.join(prodDir, KEYS_DIR_NAME);
  await mkdir(keysDir, { recursive: true, mode: 0o700 });
  await assertRegularDirectory(prodDir, keysDir, "attestation keys directory");

  const privPath = path.join(keysDir, PRIVATE_KEY_FILE);
  const pubPath = path.join(keysDir, PUBLIC_KEY_FILE);

  let privExists = false;
  try {
    await assertRegularFile(keysDir, privPath, "workstation private key");
    privExists = true;
  } catch (err) {
    if (err.code !== "ENOENT") throw err;
  }

  if (!privExists) {
    const { privateKey, publicKey } = generateKeyPairSync("ed25519", {
      privateKeyEncoding: { type: "pkcs8", format: "pem" },
      publicKeyEncoding: { type: "spki", format: "pem" },
    });
    const privHandle = await open(privPath, "wx", 0o600);
    try {
      await privHandle.writeFile(privateKey, "utf8");
      await privHandle.sync();
    } finally {
      await privHandle.close();
    }
    await writeFile(pubPath, publicKey, { mode: 0o644 });
    const meta = fingerprintPublicKey(publicKey);
    return { privateKeyPem: privateKey, publicKeyPem: publicKey, ...meta };
  }

  const verifiedPrivPath = await assertRegularFile(keysDir, privPath, "workstation private key");
  const verifiedPubPath = await assertRegularFile(keysDir, pubPath, "workstation public key");
  const [privateKeyPem, publicKeyPem] = await Promise.all([
    readFile(verifiedPrivPath, "utf8"),
    readFile(verifiedPubPath, "utf8"),
  ]);
  const meta = fingerprintPublicKey(publicKeyPem);
  return { privateKeyPem, publicKeyPem, ...meta };
}

export async function getWorkstationKeyStatus(prodDir) {
  const keysDir = path.join(prodDir, KEYS_DIR_NAME);
  let initialized = false;
  let keyId = null;
  let publicKeyFingerprint = null;
  try {
    await assertRegularDirectory(prodDir, keysDir, "attestation keys directory");
    const pubPath = await assertRegularFile(keysDir, path.join(keysDir, PUBLIC_KEY_FILE), "workstation public key");
    const pubPem = await readFile(pubPath, "utf8");
    const meta = fingerprintPublicKey(pubPem);
    initialized = true;
    keyId = meta.keyId;
    publicKeyFingerprint = meta.publicKeyFingerprint;
  } catch (err) {
    if (err.code !== "ENOENT") throw err;
  }

  let history = [];
  try {
    const histPath = await assertRegularFile(keysDir, path.join(keysDir, ROTATION_HISTORY_FILE), "key rotation history");
    const parsed = JSON.parse(await readFile(histPath, "utf8"));
    if (Array.isArray(parsed)) history = parsed;
  } catch {
    history = [];
  }

  return {
    initialized,
    scope: ATTESTATION_SCOPE,
    algorithm: ATTESTATION_ALGORITHM,
    keyId,
    publicKeyFingerprint,
    rotationCount: history.length,
    lastRotatedAt: history.length ? history[history.length - 1].rotatedAt || null : null,
  };
}

export async function rotateWorkstationKey(prodDir, { reason = "operator-rotation" } = {}) {
  await mkdir(prodDir, { recursive: true, mode: 0o700 });
  const keysDir = path.join(prodDir, KEYS_DIR_NAME);
  await mkdir(keysDir, { recursive: true, mode: 0o700 });
  await assertRegularDirectory(prodDir, keysDir, "attestation keys directory");

  const privPath = path.join(keysDir, PRIVATE_KEY_FILE);
  const pubPath = path.join(keysDir, PUBLIC_KEY_FILE);
  let previousKeyId = null;
  try {
    const existingPubPath = await assertRegularFile(keysDir, pubPath, "workstation public key");
    previousKeyId = fingerprintPublicKey(await readFile(existingPubPath, "utf8")).keyId;
  } catch (err) {
    if (err.code !== "ENOENT") throw err;
  }

  const { privateKey, publicKey } = generateKeyPairSync("ed25519", {
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
    publicKeyEncoding: { type: "spki", format: "pem" },
  });
  const suffix = token().slice(0, 12);
  const tmpPriv = `${privPath}.${suffix}.tmp`;
  const tmpPub = `${pubPath}.${suffix}.tmp`;
  try {
    const privHandle = await open(tmpPriv, "wx", 0o600);
    try {
      await privHandle.writeFile(privateKey, "utf8");
      await privHandle.sync();
    } finally {
      await privHandle.close();
    }
    const pubHandle = await open(tmpPub, "wx", 0o644);
    try {
      await pubHandle.writeFile(publicKey, "utf8");
      await pubHandle.sync();
    } finally {
      await pubHandle.close();
    }
    await rename(tmpPriv, privPath);
    await rename(tmpPub, pubPath);
  } finally {
    await rm(tmpPriv, { force: true });
    await rm(tmpPub, { force: true });
  }

  const meta = fingerprintPublicKey(publicKey);
  const rotatedAt = time();
  const histFile = path.join(keysDir, ROTATION_HISTORY_FILE);
  let history = [];
  try {
    const verifiedHist = await assertRegularFile(keysDir, histFile, "key rotation history");
    const parsed = JSON.parse(await readFile(verifiedHist, "utf8"));
    if (Array.isArray(parsed)) history = parsed;
  } catch {
    history = [];
  }
  const safeReason = typeof reason === "string" && reason.trim() ? reason.trim().slice(0, 120) : "operator-rotation";
  history.push({
    previousKeyId,
    newKeyId: meta.keyId,
    publicKeyFingerprint: meta.publicKeyFingerprint,
    rotatedAt,
    reason: safeReason,
  });
  await saveJson(histFile, history.slice(-MAX_ROTATION_HISTORY));

  return {
    rotated: true,
    previousKeyId,
    newKeyId: meta.keyId,
    publicKeyFingerprint: meta.publicKeyFingerprint,
    rotatedAt,
  };
}

export async function signCandidate({ prodDir, candDir, manifest }) {
  const keys = await ensureWorkstationKeyPair(prodDir);
  const payload = canonicalManifestPayload(manifest);
  const canonical = canonicalJson(payload);
  const payloadBytes = Buffer.from(canonical, "utf8");
  const payloadSha256 = sha256Hex(payloadBytes);
  const sig = sign(null, payloadBytes, keys.privateKeyPem).toString("base64");
  const signedAt = time();

  const record = {
    schemaVersion: ATTESTATION_SCHEMA_VERSION,
    algorithm: ATTESTATION_ALGORITHM,
    scope: ATTESTATION_SCOPE,
    keyId: keys.keyId,
    publicKeyFingerprint: keys.publicKeyFingerprint,
    signedAt,
    candidateId: payload.candidateId,
    approvedContentDigest: payload.approvedContentDigest,
    artifactDigest: payload.artifactDigest,
    payloadSha256,
    signature: sig,
  };
  await saveJson(path.join(candDir, ATTESTATION_FILE), record);
  return sanitizeAttestation(record, true);
}

export function sanitizeAttestation(record, verified = false, statusOverride = null) {
  if (!record) {
    return {
      present: false,
      verified: false,
      status: statusOverride || "unsigned",
      algorithm: null,
      scope: null,
      keyId: null,
      signedAt: null,
      payloadSha256: null,
    };
  }
  return {
    present: true,
    verified: Boolean(verified),
    status: statusOverride || (verified ? "verified" : "invalid"),
    algorithm: typeof record.algorithm === "string" ? record.algorithm : null,
    scope: typeof record.scope === "string" ? record.scope : null,
    keyId: typeof record.keyId === "string" ? record.keyId : null,
    signedAt: typeof record.signedAt === "string" ? record.signedAt : null,
    payloadSha256: typeof record.payloadSha256 === "string" ? record.payloadSha256 : null,
  };
}

export async function verifyAttestation({ prodDir, candDir, manifest, requireAttestation = false }) {
  const attPath = path.join(candDir, ATTESTATION_FILE);
  let verifiedAttPath;
  try {
    verifiedAttPath = await assertRegularFile(candDir, attPath, "release attestation");
  } catch (err) {
    if (err.code === "ENOENT") {
      return {
        ...sanitizeAttestation(null, false, "unsigned"),
        issues: requireAttestation ? ["Release candidate is unsigned (missing attestation.json)."] : [],
      };
    }
    return {
      ...sanitizeAttestation(null, false, "invalid"),
      present: true,
      issues: [`Attestation file failed safety verification: ${err.message}`],
    };
  }

  let record;
  try {
    record = JSON.parse(await readFile(verifiedAttPath, "utf8"));
  } catch {
    return {
      ...sanitizeAttestation(null, false, "invalid"),
      present: true,
      issues: ["Attestation file is unreadable or malformed JSON."],
    };
  }

  const issues = [];
  if (!record || typeof record !== "object" || Array.isArray(record)) {
    issues.push("Attestation payload must be a JSON object.");
  }
  if (record?.schemaVersion !== ATTESTATION_SCHEMA_VERSION) {
    issues.push("Unsupported attestation schema version.");
  }
  if (record?.algorithm !== ATTESTATION_ALGORITHM) {
    issues.push("Unsupported attestation signature algorithm (expected ed25519).");
  }
  if (record?.scope !== ATTESTATION_SCOPE) {
    issues.push("Unexpected attestation trust scope.");
  }
  if (typeof record?.signature !== "string" || !/^[A-Za-z0-9+/=]{64,256}$/.test(record.signature)) {
    issues.push("Malformed attestation signature encoding.");
  }

  const payload = canonicalManifestPayload(manifest);
  const canonical = canonicalJson(payload);
  const payloadBytes = Buffer.from(canonical, "utf8");
  const expectedPayloadSha256 = sha256Hex(payloadBytes);

  if (record?.candidateId !== payload.candidateId) {
    issues.push("Attestation candidateId does not match manifest (possible replay across candidates).");
  }
  if (record?.approvedContentDigest !== payload.approvedContentDigest) {
    issues.push("Attestation approvedContentDigest does not match manifest.");
  }
  if (record?.artifactDigest !== payload.artifactDigest) {
    issues.push("Attestation artifactDigest does not match manifest.");
  }
  if (record?.payloadSha256 !== expectedPayloadSha256) {
    issues.push("Attestation payload digest does not match canonical manifest.");
  }

  let trustedKey;
  let keyMissing = false;
  let keyMismatch = false;
  try {
    const keysDir = path.join(prodDir, KEYS_DIR_NAME);
    await assertRegularDirectory(prodDir, keysDir, "attestation keys directory");
    const pubPath = await assertRegularFile(keysDir, path.join(keysDir, PUBLIC_KEY_FILE), "workstation public key");
    const pubPem = await readFile(pubPath, "utf8");
    trustedKey = fingerprintPublicKey(pubPem);
  } catch (err) {
    if (err.code === "ENOENT") {
      keyMissing = true;
      issues.push("Workstation attestation key is absent (for example, after a clean-workstation backup restore). Prepare a fresh release candidate to sign with this workstation's key.");
    } else {
      issues.push(`Trusted workstation attestation public key is unavailable or unsafe: ${err.message}`);
    }
  }

  if (trustedKey) {
    if (record?.keyId !== trustedKey.keyId || record?.publicKeyFingerprint !== trustedKey.publicKeyFingerprint) {
      keyMismatch = true;
      issues.push("Attestation keyId does not match this workstation's current trusted Ed25519 key (key may have been rotated or candidate originated on another workstation). Prepare a fresh release candidate.");
    } else if (issues.length === 0) {
      const ok = verify(null, payloadBytes, trustedKey.keyObj, Buffer.from(record.signature, "base64"));
      if (!ok) {
        issues.push("Ed25519 cryptographic signature verification failed (manifest or signature tampered).");
      }
    }
  }

  const verified = issues.length === 0;
  const statusOverride = verified
    ? "verified"
    : keyMissing
      ? "key_missing"
      : keyMismatch
        ? "key_mismatch"
        : "invalid";
  return {
    ...sanitizeAttestation(record, verified, statusOverride),
    keyMissing,
    keyMismatch,
    issues,
  };
}
