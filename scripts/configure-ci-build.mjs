import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";

const allowed = new Set([
  "VITE_FIREBASE_API_KEY", "VITE_FIREBASE_AUTH_DOMAIN", "VITE_FIREBASE_PROJECT_ID",
  "VITE_FIREBASE_STORAGE_BUCKET", "VITE_FIREBASE_MESSAGING_SENDER_ID",
  "VITE_FIREBASE_APP_ID", "VITE_FIREBASE_MEASUREMENT_ID", "VITE_PORTFOLIO_URL",
  "VITE_DRAFT_API_URL", "VITE_BOOKING_URL",
]);
for (const app of ["admin", "customer"]) {
  const config = JSON.parse(process.env[app.toUpperCase() + "_WEB_CONFIG"] || "{}");
  assert(config && !Array.isArray(config) && typeof config === "object");
  assert.equal(config.VITE_FIREBASE_PROJECT_ID, "khaled-ai-intake", app + ": wrong Firebase project");
  assert(typeof config.VITE_FIREBASE_API_KEY === "string" && /^AIza[\w-]{35}$/.test(config.VITE_FIREBASE_API_KEY), app + ": missing Web API key");
  if (app === "admin") {
    for (const key of ["VITE_FIREBASE_APP_ID", "VITE_FIREBASE_AUTH_DOMAIN", "VITE_DRAFT_API_URL"])
      assert(config[key], app + ": missing " + key);
  }
  const lines = Object.entries(config).map(([name, value]) => {
    assert(allowed.has(name) && typeof value === "string" && !/[\r\n$"'#\\]/.test(value), app + ": invalid build setting " + name);
    return name + "=" + value;
  });
  writeFileSync(new URL("../" + app + "/.env.production.local", import.meta.url), lines.join("\n") + "\n", { flag: "wx", mode: 0o600 });
}
