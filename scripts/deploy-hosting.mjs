import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const cwd = fileURLToPath(new URL("..", import.meta.url));
const project = "khaled-ai-intake";
const out = (cmd, args) => execFileSync(cmd, args, { cwd, encoding: "utf8" }).trim();
const run = (cmd, args) => execFileSync(cmd, args, { cwd, stdio: "inherit" });
const git = (...args) => out("git", args);

assert.equal(git("branch", "--show-current"), "main", "Deploy from main only");
assert.equal(git("status", "--porcelain"), "", "Working tree must be clean");
const remote = git("remote", "get-url", "origin");
assert.match(remote, /^(?:https:\/\/github\.com\/|git@github\.com:)KYA24\/khaled-ai-intake(?:\.git)?$/i);
const head = git("rev-parse", "HEAD");
const checkRemote = () => assert.equal(git("ls-remote", "origin", "refs/heads/main").split(/\s/)[0], head, "Local main must match GitHub");
checkRemote();
const config = JSON.parse(readFileSync(new URL("../firebase.json", import.meta.url)));
assert.deepEqual(Object.keys(config), ["hosting"], "Root config must be Hosting only");
assert.equal(config.hosting.site, project);
assert.equal(config.hosting.public, "dist-hosting");
for (const app of ["admin", "customer"]) run("npm", ["ci", "--prefix", app, "--no-audit"]);
for (const app of ["admin", "customer"]) run("npm", ["audit", "--prefix", app, "--audit-level=high"]);
run("npm", ["test"]);
run("npm", ["run", "build"]);
checkRemote();
assert.equal(git("status", "--porcelain"), "", "Tracked files changed during build");
run("firebase", ["deploy", "--only", "hosting", "--project", project, "--non-interactive", "--message", "main " + head.slice(0, 12)]);

run("node", ["scripts/verify-hosting.mjs"]);
