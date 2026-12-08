import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

export async function smokeRelease(env) {
  const reservation = createServer();
  reservation.listen(0, "127.0.0.1");
  await once(reservation, "listening");
  const { port } = reservation.address();
  await new Promise((resolve, reject) => {
    reservation.close((error) => error ? reject(error) : resolve());
  });

  const cli = fileURLToPath(new URL("../node_modules/next/dist/bin/next", import.meta.url));
  const server = spawn(process.execPath, [cli, "start", "--hostname", "127.0.0.1", "--port", String(port)], {
    env,
    stdio: "inherit",
    windowsHide: true,
  });
  let serverError;
  server.on("error", (error) => { serverError = error; });
  const get = (path) => fetch(`http://127.0.0.1:${port}${path}`, {
    redirect: "manual",
    signal: AbortSignal.timeout(5000),
  });

  try {
    let ready = false;
    for (let attempt = 0; attempt < 40; attempt++) {
      if (serverError || server.exitCode !== null) throw serverError ?? new Error("Local Next.js server exited.");
      try {
        const response = await get("/");
        ready = response.ok;
        await response.body?.cancel();
        if (ready) break;
      } catch {
        // The server can refuse connections before it starts listening.
      }
      await delay(250);
    }
    if (!ready) throw new Error("The built application did not become ready on local loopback.");

    for (const [path, expected] of [
      ["/", 200], ["/products", 200], ["/bulletin", 200], ["/contact", 200],
      ["/robots.txt", 200], ["/sitemap.xml", 200], ["/admin/login", 200],
      ["/api/admin/content", 401], ["/release-smoke-missing-page", 404],
    ]) {
      const response = await get(path);
      await response.body?.cancel();
      if (response.status !== expected) {
        throw new Error(`${path} returned HTTP ${response.status}, expected ${expected}.`);
      }
      console.log(`${path} HTTP ${response.status}`);
    }
  } finally {
    if (server.exitCode === null && server.pid) server.kill();
  }
}
