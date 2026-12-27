import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const base = new URL(process.argv[2] || "https://khaled-ai-intake.web.app");
assert(base.origin === "https://khaled-ai-intake.web.app" || (base.protocol === "http:" && base.hostname === "127.0.0.1"), "Unexpected verification origin");
const root = new URL("../dist-hosting/", import.meta.url);
const routes = new Map([
  ["/", "index.html"],
  ...["", "/analytics", "/ai-usage", "/content-studio", "/live-reports", "/settings"].map(route => ["/admin" + route, "admin-shell.html"]),
  ["/app-version.json", "app-version.json"],
  ["/admin-app-version.json", "admin-app-version.json"],
]);
for (const entry of ["index.html", "admin-shell.html"]) {
  const html = readFileSync(new URL(entry, root), "utf8");
  const assets = [...html.matchAll(/["'](\/assets\/[^"']+\.(?:js|css))["']/g)].map(match => match[1]);
  assert(assets.length >= 2, "Missing entry assets: " + entry);
  for (const asset of assets) routes.set(asset, asset.slice(1));
}
for (const [route, file] of routes) {
  const url = new URL(route, base);
  url.searchParams.set("verify-release", Date.now().toString());
  const response = await fetch(url, {cache:"no-store", redirect:"error", signal:AbortSignal.timeout(15000)});
  assert.equal(response.status, 200, route);
  const expected = readFileSync(new URL(file, root));
  const actual = Buffer.from(await response.arrayBuffer());
  assert(actual.equals(expected), "Unexpected release content at " + route);
  console.log("Verified " + route);
}
