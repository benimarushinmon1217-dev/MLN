import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";

const output = new URL("../out/", import.meta.url);
const files = readdirSync(output, { recursive: true }).map((file) => file.replaceAll("\\", "/"));
const routes = files.filter((file) => file.endsWith("index.html"));
const required = ["index.html", "about/index.html", "products/index.html", "services/index.html",
  "bulletin/index.html", "contact/index.html", "robots.txt", "sitemap.xml", "404.html"];

for (const filename of required) {
  assert.ok(files.includes(filename), "Missing export: " + filename);
}

for (const section of ["products", "bulletin"]) {
  assert.ok(routes.some((file) => file.startsWith(section + "/") && file.split("/").length === 3),
    "Missing detail exports: " + section);
}

assert.ok(!files.some((file) => /^(?:admin|api|functions)(?:[/\.]|$)/.test(file)),
  "Backend route found in static export");

for (const route of routes) {
  const html = readFileSync(new URL(route, output), "utf8");
  for (const asset of html.matchAll(/(?:src|poster)="(\/(?:_next|images|videos)\/[^"]+)"/g)) {
    const file = asset[1].split("?")[0].slice(1);
    assert.ok(existsSync(new URL(file, output)), route + " refers to missing " + file);
  }
}

console.log("Verified " + routes.length + " HTML indexes, metadata, and local asset references.");
