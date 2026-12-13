import { lookup } from "node:dns/promises";
import { request as httpsRequest } from "node:https";
import { BlockList, isIP } from "node:net";
import { inspectReferences } from "../src/content/schema.mjs";

const reserved = new BlockList();
for (const [address, prefix] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16],
  ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.88.99.0", 24], ["192.168.0.0", 16],
  ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 3],
]) reserved.addSubnet(address, prefix, "ipv4");
for (const [address, prefix] of [
  ["2001::", 23], ["2001:db8::", 32], ["2002::", 16], ["3fff::", 20],
]) reserved.addSubnet(address, prefix, "ipv6");
const unicast = new BlockList();
unicast.addSubnet("2000::", 3, "ipv6");
const bootstrap = "https://data.iana.org/rdap/dns.json";
const hostnamePattern = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])$/iu;
const localName = /\.(?:test|example|invalid|local|internal|localhost|onion|arpa)$/iu;

export function isPublicAddress(address) {
  const version = isIP(address);
  if (version === 4) return !reserved.check(address, "ipv4");
  return version === 6 && !address.includes("%") && unicast.check(address, "ipv6") && !reserved.check(address, "ipv6");
}

export function publicHttpsUrl(value, { origin = false } = {}) {
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password || url.port || url.hostname.length > 253 ||
      isIP(url.hostname) || !hostnamePattern.test(url.hostname) || localName.test(url.hostname) ||
      (origin && (url.pathname !== "/" || url.search || url.hash))) {
    throw new Error("Choose a public HTTPS address without credentials or a custom port.");
  }
  url.hash = "";
  return url;
}

function date(value) {
  const time = Date.parse(value);
  return Number.isFinite(time) ? new Date(time).toISOString() : null;
}

function safeCode(error) {
  return typeof error?.code === "string" && /^[A-Z\d_-]{1,64}$/u.test(error.code)
    ? error.code : "UNAVAILABLE";
}

async function deadline(action, milliseconds, signal) {
  const expiry = AbortSignal.timeout(milliseconds);
  const gate = signal ? AbortSignal.any([expiry, signal]) : expiry;
  gate.throwIfAborted();
  let abort;
  try {
    return await Promise.race([
      action(gate),
      new Promise((_, reject) => {
        abort = () => reject(Object.assign(new Error("Diagnostic timed out or was cancelled."), { code: "TIMEOUT" }));
        gate.addEventListener("abort", abort, { once: true });
      }),
    ]);
  } finally {
    if (abort) gate.removeEventListener("abort", abort);
  }
}

export async function resolvePublicHost(hostname, { resolver = lookup, signal } = {}) {
  const addresses = await deadline(() => resolver(hostname, { all: true }), 6000, signal);
  if (!Array.isArray(addresses) || !addresses.length || addresses.length > 64 ||
      addresses.some(({ address, family }) => isIP(address) !== family || !isPublicAddress(address))) {
    throw Object.assign(new Error("DNS answers must resolve exclusively to public addresses."), { code: "PUBLIC_DNS_REQUIRED" });
  }
  return addresses;
}

export async function requestPublic(value, {
  method = "HEAD", jsonLimit = 0, resolver = lookup, request = httpsRequest, signal,
} = {}) {
  const url = publicHttpsUrl(value);
  const addresses = await resolvePublicHost(url.hostname, { resolver, signal });
  const start = performance.now();
  return deadline((gate) => new Promise((resolve, reject) => {
    const options = {
      method, signal: gate, agent: false, rejectUnauthorized: true,
      headers: { Accept: jsonLimit ? "application/rdap+json, application/json" : "*/*", "User-Agent": "MLN-Atlas-Diagnostics/1" },
      lookup(_name, settings, callback) {
        const candidates = settings.family ? addresses.filter(({ family }) => family === settings.family) : addresses;
        const target = candidates[0];
        if (!target) return callback(Object.assign(new Error("No permitted DNS address for this connection."), { code: "PUBLIC_DNS_REQUIRED" }));
        if (settings.all) return callback(null, candidates);
        return callback(null, target.address, target.family);
      },
    };
    const req = request(url, options, (response) => {
      const peer = response.socket.getPeerCertificate?.() ?? {};
      const result = {
        status: response.statusCode,
        location: response.headers.location,
        durationMs: Math.round(performance.now() - start),
        certificate: peer.valid_to ? {
          validFrom: date(peer.valid_from),
          validTo: date(peer.valid_to),
          issuer: typeof peer.issuer?.CN === "string" ? peer.issuer.CN.slice(0, 120) : null,
        } : null,
      };
      response.on("error", reject);
      if (!jsonLimit || result.status !== 200) {
        resolve(result);
        response.destroy();
        return;
      }
      let bytes = 0;
      const parts = [];
      response.on("data", (part) => {
        bytes += part.length;
        if (bytes > jsonLimit) {
          const error = Object.assign(new Error("Diagnostic response exceeded its size limit."), { code: "RESPONSE_TOO_LARGE" });
          response.destroy(error);
          return;
        }
        parts.push(part);
      });
      response.on("end", () => {
        try {
          resolve({ ...result, json: JSON.parse(Buffer.concat(parts, bytes).toString("utf8")) });
        } catch (error) {
          reject(error);
        }
      });
    });
    req.on("error", reject);
    req.end();
  }), 10000, signal);
}

async function checkedStatus(url, probe, signal) {
  try {
    let response = await probe(url, { signal });
    if ([405, 501].includes(response.status)) response = await probe(url, { method: "GET", signal });
    const { status, certificate, durationMs } = response;
    let redirect = null;
    if (typeof response.location === "string") {
      try {
        const target = new URL(response.location, url);
        redirect = { destination: `${target.origin}${target.pathname}`, sameOrigin: target.origin === url.origin };
      } catch {
        redirect = { destination: "Invalid redirect target", sameOrigin: false };
      }
    }
    const state = status >= 200 && status < 300 ? "verified" : status >= 300 && status < 400 ? "redirect" :
      [401, 403, 429].includes(status) ? "unavailable" : "failed";
    return { state, status, redirect, certificate, durationMs };
  } catch (error) {
    return { state: "unavailable", code: safeCode(error) };
  }
}

export async function domainExpiration(hostname, { probe = requestPublic, signal } = {}) {
  try {
    const domain = publicHttpsUrl(`https://${hostname}`, { origin: true }).hostname.replace(/^www\./u, "");
    const last = domain.split(".").at(-1);
    const registry = await probe(new URL(bootstrap), { method: "GET", jsonLimit: 256 * 1024, signal });
    if (registry.status !== 200 || !Array.isArray(registry.json?.services)) {
      return { state: "unavailable", reason: "The IANA RDAP bootstrap was unavailable." };
    }
    const service = registry.json.services.find((entry) => Array.isArray(entry?.[0]) && entry[0].includes(last));
    const provider = Array.isArray(service?.[1]) ? service[1].find((entry) => typeof entry === "string" && entry.startsWith("https://")) : null;
    if (!provider) return { state: "unavailable", reason: "IANA lists no HTTPS RDAP service for this domain ending." };
    const base = publicHttpsUrl(provider);
    if (!base.pathname.endsWith("/")) base.pathname += "/";
    let host = publicHttpsUrl(new URL(`domain/${domain}`, base));
    let result = await probe(host, { method: "GET", jsonLimit: 512 * 1024, signal });
    if (result.status >= 300 && result.status < 400 && result.location) {
      host = publicHttpsUrl(new URL(result.location, host));
      result = await probe(host, { method: "GET", jsonLimit: 512 * 1024, signal });
    }
    const found = result.json;
    if (result.status !== 200 || found?.objectClassName !== "domain" ||
        found.ldhName?.toLowerCase() !== domain || !Array.isArray(found.events)) {
      return { state: "unavailable", reason: "The authoritative RDAP service did not confirm this exact name." };
    }
    const expiry = date(found.events.find((event) => event?.eventAction === "expiration")?.eventDate);
    return expiry ? { state: "verified", domain, expiry, source: host.origin } :
      { state: "unavailable", reason: "The domain record has no registration expiry event." };
  } catch (error) {
    return { state: "unavailable", reason: "The registration data could not be verified.", code: safeCode(error) };
  }
}

export async function diagnoseSite({ siteOrigin, registration = false } = {}, { probe = requestPublic, resolver = lookup, signal } = {}) {
  const checkedAt = new Date().toISOString();
  let origin;
  try {
    origin = publicHttpsUrl(siteOrigin, { origin: true });
  } catch {
    return { state: "unavailable", checkedAt, reason: "Configure an authorized public HTTPS site origin." };
  }
  let addresses;
  try {
    addresses = await resolvePublicHost(origin.hostname, { resolver, signal });
  } catch (error) {
    return { state: "unavailable", checkedAt, origin: origin.origin, dns: { state: "unavailable", code: safeCode(error) } };
  }
  const [availability, robots, sitemap, expiration] = await Promise.all([
    checkedStatus(origin, probe, signal),
    checkedStatus(new URL("/robots.txt", origin), probe, signal),
    checkedStatus(new URL("/sitemap.xml", origin), probe, signal),
    registration ? domainExpiration(origin.hostname, { probe, signal }) :
      Promise.resolve({ state: "not-requested", reason: "Domain registration lookup has not been requested." }),
  ]);
  return {
    state: availability.state,
    checkedAt,
    origin: origin.origin,
    dns: { state: "verified", ipv4: addresses.filter(({ family }) => family === 4).map(({ address }) => address),
      ipv6: addresses.filter(({ family }) => family === 6).map(({ address }) => address) },
    availability,
    search: { robots, sitemap },
    registration: expiration,
  };
}

export async function checkExternalLinks({ content, links, limit = 16 } = {}, { probe = requestPublic, signal } = {}) {
  if (!Number.isInteger(limit) || limit < 1 || limit > 32) throw new Error("Choose a link-check limit from 1 to 32.");
  const candidates = links ?? inspectReferences(content).filter(({ kind }) => kind === "url").map(({ target }) => target);
  const values = [...new Set(candidates.filter((item) => typeof item === "string" && /^https:/iu.test(item)))];
  const checked = [];
  for (let start = 0; start < Math.min(values.length, limit); start += 4) {
    signal?.throwIfAborted();
    checked.push(...await Promise.all(values.slice(start, Math.min(start + 4, limit)).map(async (value) => {
      let url;
      try {
        url = publicHttpsUrl(value);
      } catch {
        return { state: "unavailable", code: "PUBLIC_HTTPS_REQUIRED" };
      }
      const result = await checkedStatus(url, probe, signal);
      return { url: `${url.origin}${url.pathname}`, state: result.state, status: result.status,
        code: result.code, redirect: result.redirect, durationMs: result.durationMs };
    })));
  }
  return { checkedAt: new Date().toISOString(), checked, remaining: values.length - checked.length };
}

export async function diagnosePublicSite({ origin, externalLinks = [], signal }, dependencies = {}) {
  const options = { ...dependencies, signal };
  const [site, links] = await Promise.all([
    diagnoseSite({ siteOrigin: origin, registration: true }, options),
    checkExternalLinks({ links: externalLinks }, options),
  ]);
  return { ...site, externalLinks: links };
}
