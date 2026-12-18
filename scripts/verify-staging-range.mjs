import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

async function discardBody(response) {
  const reader = response.body?.getReader();
  if (!reader) return;
  let bytes = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return;
      bytes += value.byteLength;
      if (bytes > 25 * 1024 * 1024) { await reader.cancel(); return; }
    }
  } catch (error) {
    await reader.cancel().catch(() => {});
    throw error;
  } finally { reader.releaseLock(); }
}

export async function checkRangeResponse(response, expected) {
  const fail = async (message) => { await discardBody(response); throw new Error(message); };
  const header = response.headers.get("content-range") ?? "";
  if (expected.unsatisfiable) {
    const match = /^bytes \*\/(\d+)$/i.exec(header);
    if (response.status !== 416 || !match || Number(match[1]) !== expected.total) return fail(`Expected 416 and matching Content-Range, received ${response.status} ${header}`);
    await discardBody(response);
    return Number(match[1]);
  }
  const match = /^bytes (\d+)-(\d+)\/(\d+)$/i.exec(header);
  if (response.status !== 206 || !match) return fail(`Expected 206 and Content-Range, received ${response.status} ${header}`);
  const [, a, b, n] = match.map(Number);
  const length = b - a + 1;
  if (![a, b, n].every(Number.isSafeInteger) || a !== expected.start || b !== Math.min(expected.end, n - 1) || length <= 0 || b >= n) {
    return fail(`Unexpected Content-Range ${header}`);
  }
  const declared = response.headers.get("content-length");
  if (declared !== null && Number(declared) !== length) return fail("Content-Length does not match the range");
  const reader = response.body?.getReader();
  if (!reader) throw new Error("Missing response body");
  let received = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      received += value.byteLength;
      if (received > length) throw new Error("Range body exceeds the declared interval");
    }
  } catch (error) {
    await reader.cancel().catch(() => {});
    throw error;
  } finally { reader.releaseLock(); }
  if (received !== length) throw new Error("Range body length does not match Content-Range");
  return n;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const url = new URL(process.argv[2] ?? "about:blank");
  if (!(url.protocol === "https:" || (url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname))) ||
      url.username || url.password || !url.pathname.endsWith(".mp4")) throw new Error("Provide an explicit HTTPS MP4 URL or loopback test URL.");
  const request = (range) => fetch(url, { headers: { Range: range, "Accept-Encoding": "identity" }, redirect: "manual", signal: AbortSignal.timeout(20000) });
  const total = await checkRangeResponse(await request("bytes=0-31"), { start: 0, end: 31 });
  await checkRangeResponse(await request(`bytes=${total}-`), { unsatisfiable: true, total });
  console.log(`Range acceptance passed for ${url.origin}${url.pathname} (${total} bytes).`);
}
