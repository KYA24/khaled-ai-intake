import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import * as fs from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../..", import.meta.url));
const stage = fs.mkdtempSync(join(root, ".hosting-stage-qa-"));
const combined = join(stage, "combined");

export const QA_PROJECT_ID = "demo-khaled-ai-intake-qa";
export const QA_ADMIN_EMAIL = "antigravity-qa@khaled-ai-intake.local";

const qaEnv = {
  ...process.env,
  VITE_FIREBASE_PROJECT_ID: QA_PROJECT_ID,
  VITE_FIREBASE_API_KEY: "demo-antigravity-qa-api-key",
  VITE_FIREBASE_AUTH_DOMAIN: `${QA_PROJECT_ID}.firebaseapp.com`,
  VITE_FIREBASE_STORAGE_BUCKET: `${QA_PROJECT_ID}.appspot.com`,
  VITE_FIREBASE_MESSAGING_SENDER_ID: "000000000000",
  VITE_FIREBASE_APP_ID: "1:000000000000:web:antigravityqa",
  VITE_FIREBASE_MEASUREMENT_ID: "",
  VITE_FIREBASE_EMULATOR_HOST: "127.0.0.1",
  VITE_FIREBASE_AUTH_EMULATOR_PORT: "9099",
  VITE_FIREBASE_FIRESTORE_EMULATOR_PORT: "8080",
  VITE_QA_ADMIN_EMAIL: QA_ADMIN_EMAIL,
  VITE_DRAFT_API_URL: "http://127.0.0.1:5050/qa-disabled-draft-api",
  VITE_BOOKING_URL: "https://example.invalid/qa-booking",
};

function copy(dir, base, app) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const src = join(dir, entry.name);
    if (entry.isDirectory()) {
      copy(src, base, app);
      continue;
    }
    if (!entry.isFile()) throw Error("Unexpected output: " + src);
    let name = relative(base, src);
    if (app === "admin" && name === "index.html") name = "admin-shell.html";
    if (["app-version.json", "admin-app-version.json"].includes(name)) continue;
    const dest = join(combined, name);
    const data = fs.readFileSync(src);
    if (fs.existsSync(dest)) {
      if (!data.equals(fs.readFileSync(dest))) throw Error("Conflicting QA asset: " + name);
      continue;
    }
    fs.mkdirSync(dirname(dest), { recursive: true });
    fs.writeFileSync(dest, data);
  }
}

try {
  // Generate isolated QA Firestore rules from admin/firestore.rules without modifying the source file.
  const sourceRules = fs.readFileSync(join(root, "admin", "firestore.rules"), "utf8");
  const ownerLine = "function isOwner() { return request.auth != null && request.auth.token.email == 'k.alateeq.cis@gmail.com'; }";
  if (!sourceRules.includes(ownerLine)) {
    throw Error("Expected isOwner() rule not found in admin/firestore.rules");
  }
  const qaRules = sourceRules.replace(
    ownerLine,
    `function isOwner() { return request.auth != null && request.auth.token.email == '${QA_ADMIN_EMAIL}'; }`,
  );
  fs.writeFileSync(join(root, "scripts", "qa", ".generated-firestore.qa.rules"), qaRules, "utf8");

  for (const app of ["customer", "admin"]) {
    const cwd = join(root, app);
    const out = join(stage, app);
    execFileSync("npm", ["run", "build", "--", "--mode", "qa", "--outDir", out], {
      cwd,
      env: qaEnv,
      stdio: "inherit",
    });
    copy(out, out, app);
  }

  const hash = createHash("sha256");
  for (const page of ["index.html", "admin-shell.html"]) {
    const html = fs.readFileSync(join(combined, page), "utf8");
    const assets = [...html.matchAll(/["'](\/assets\/[^"']+\.(?:js|css))["']/g)].map((x) => x[1]);
    if (assets.length < 2) throw Error("Missing QA assets: " + page);
    for (const asset of assets) hash.update(fs.readFileSync(join(combined, asset.slice(1))));
    hash.update(html);
  }
  const version = JSON.stringify({ version: "qa-" + hash.digest("hex").slice(0, 16) }) + "\n";
  for (const name of ["app-version.json", "admin-app-version.json"]) {
    fs.writeFileSync(join(combined, name), version);
  }

  const dest = join(root, "dist-qa");
  const old = join(stage, "previous");
  if (fs.existsSync(dest)) fs.renameSync(dest, old);
  try {
    fs.renameSync(combined, dest);
  } catch (error) {
    if (fs.existsSync(old)) fs.renameSync(old, dest);
    throw error;
  }
  console.log(`Isolated QA Hosting output ready in dist-qa/ (project=${QA_PROJECT_ID}, qaAdmin=${QA_ADMIN_EMAIL})`);
} finally {
  fs.rmSync(stage, { recursive: true, force: true });
}
