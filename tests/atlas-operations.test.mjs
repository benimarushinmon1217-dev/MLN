import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import test from "node:test";
import { checkExternalLinks, diagnoseSite, isPublicAddress, publicHttpsUrl, requestPublic, resolvePublicHost } from "../studio/diagnostics.mjs";
import { generateReport } from "../studio/reporting.mjs";

const globalAddresses = [{ address: "93.184.215.14", family: 4 }, { address: "2606:2800:220:1:248:1893:25c8:1946", family: 6 }];
const checkedAt = "2026-12-12T06:00:00.000Z";

test("Site diagnostics accept public addresses and reject local, special and mixed DNS answers", async () => {
  assert.equal(isPublicAddress("93.184.215.14"), true);
  assert.equal(isPublicAddress("2606:2800:220:1:248:1893:25c8:1946"), true);
  for (const address of ["127.0.0.1", "10.0.0.1", "100.64.0.1", "169.254.1.1", "172.16.0.1", "192.0.2.1", "224.0.0.1",
    "::1", "fd00::1", "fe80::10", "::ffff:7f00:1", "2001:db8::1", "2002:7f00:0101::1", "3fff::1"]) {
    assert.equal(isPublicAddress(address), false, address);
  }
  for (const url of ["http://example.org", "https://localhost", "https://proxy.internal", "https://127.0.0.1",
    "https://[::1]", "https://example.org:444", "https://username:password@example.org/"]) {
    assert.throws(() => publicHttpsUrl(url), /public HTTPS/iu);
  }
  assert.deepEqual(await resolvePublicHost("example.org", { resolver: async () => globalAddresses }), globalAddresses);
  await assert.rejects(resolvePublicHost("example.org", {
    resolver: async () => [...globalAddresses, { address: "127.0.0.1", family: 4 }],
  }), { code: "PUBLIC_DNS_REQUIRED" });
});

test("HTTPS diagnostics connect only to prevalidated DNS answers and keep certificate validation enabled", async () => {
  let requestCount = 0;
  const request = (url, options, callback) => {
    requestCount++;
    assert.equal(url.hostname, "example.org");
    assert.equal(options.rejectUnauthorized, true);
    assert.equal(options.agent, false);
    options.lookup("example.org", { all: true }, (error, records) => {
      assert.equal(error, null);
      assert.deepEqual(records, globalAddresses);
    });
    const outgoing = new EventEmitter();
    outgoing.end = () => {
      const response = new EventEmitter();
      response.socket = { getPeerCertificate: () => ({ valid_to: "Dec 31 12:00:00 2026 GMT", issuer: { CN: "Fixture CA" } }) };
      response.headers = {};
      response.statusCode = 200;
      response.destroy = () => {};
      callback(response);
    };
    return outgoing;
  };
  const result = await requestPublic("https://example.org/", { resolver: async () => globalAddresses, request });
  assert.equal(result.status, 200);
  assert.equal(result.certificate.validTo, "2026-12-31T12:00:00.000Z");
  await assert.rejects(requestPublic("https://example.org/", {
    resolver: async () => [{ address: "127.0.0.1", family: 4 }], request,
  }), { code: "PUBLIC_DNS_REQUIRED" });
  assert.equal(requestCount, 1);
});

test("Site and link diagnostics distinguish verified evidence, redirects and unavailable responses", async () => {
  const observed = [];
  const probe = async (url, options) => {
    observed.push([url.href, options.method ?? "HEAD"]);
    if (url.hostname === "data.iana.org") return { status: 200, json: { services: [[["org"], ["https://rdap.example.org/"]]] } };
    if (url.hostname === "rdap.example.org") return { status: 200, json: { objectClassName: "domain", ldhName: "example.org",
      events: [{ eventAction: "expiration", eventDate: "2030-02-01T00:00:00.000Z" }] } };
    if (url.pathname === "/sitemap.xml") return { status: 302, location: "https://other.example.org/sitemap.xml?private=query" };
    if (url.pathname === "/robots.txt") return { status: options.method === "GET" ? 200 : 405 };
    if (url.pathname === "/removed") return { status: 404 };
    if (url.pathname === "/limited") return { status: 429 };
    return { status: 200 };
  };
  const unavailable = await diagnoseSite({ siteOrigin: "https://example.invalid" }, { probe });
  assert.equal(unavailable.state, "unavailable");
  assert.deepEqual(observed, []);
  const site = await diagnoseSite({ siteOrigin: "https://www.example.org", registration: true },
    { probe, resolver: async () => globalAddresses });
  assert.equal(site.state, "verified");
  assert.equal(site.search.robots.state, "verified");
  assert.equal(site.search.sitemap.state, "redirect");
  assert.deepEqual(site.search.sitemap.redirect, { destination: "https://other.example.org/sitemap.xml", sameOrigin: false });
  assert.equal(site.registration.expiry, "2030-02-01T00:00:00.000Z");
  assert.equal(observed.some(([url]) => url.includes("other.example.org")), false);
  const results = await checkExternalLinks({ links: [
    "https://example.org/removed", "https://example.org/limited?token=hidden", "https://example.org/removed",
    "https://127.0.0.1", "mailto:operator@example.org", "https://example.org/another",
  ], limit: 3 }, { probe });
  assert.deepEqual(results.checked.map((item) => item.state), ["failed", "unavailable", "unavailable"]);
  assert.equal(results.checked[1].url, "https://example.org/limited");
  assert.equal(results.remaining, 1);
});

test("Generated reports distinguish measured evidence from simulated deployment and omit private labels and logs", async () => {
  const revision = "a".repeat(40);
  const inputs = {
    outcomes: [{ operation: "lint", status: "success", finishedAt: checkedAt, durationMs: 321, log: "PRIVATE_LOG_SENTINEL" },
      { operation: "draft-edit", status: "success", finishedAt: checkedAt }],
    releases: [
      { state: "live-verified", revision, deployment: { mode: "git" }, live: { verified: true, checkedAt },
        changes: [{ section: "products", action: "added", slug: "PRIVATE_CHANGE_SENTINEL" }] },
      { state: "live-verified", revision, deployment: { mode: "simulated" }, live: { verified: true, checkedAt },
        changes: [{ section: "products", action: "added" }, { section: "products", action: "added" }] },
    ],
    backup: [{ kind: "backup", verifiedAt: checkedAt, name: "PRIVATE_BACKUP_PATH" }],
    freshness: [{ id: "PRIVATE_DRAFT_CONTENT" }],
    health: { routes: 7, count: 53, bytes: 1024, mediaBytes: 512, javascriptGzip: 100, cssGzip: 20 },
  };
  const manager = await generateReport({ kind: "management", ...inputs });
  const text = manager.data.toString("utf8");
  assert.match(text, /1 product additions/u);
  assert.doesNotMatch(text, /2 product additions|PRIVATE_|draft edit/u);
  assert.match(text, /lint success in 321 ms/u);
  const engineering = (await generateReport({ kind: "agent", ...inputs })).data.toString("utf8");
  assert.match(engineering, /7 HTML routes and 53 files/u);
  assert.match(engineering, /simulated remote/u);
  assert.match(engineering, /studio\/recovery\.mjs/u);
  assert.doesNotMatch(engineering, /PRIVATE_/u);
});
