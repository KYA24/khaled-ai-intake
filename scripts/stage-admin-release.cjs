// Run with the signed-in Firebase CLI. Stages Hosting only; never writes rules.
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const crypto = require("node:crypto");
const { execFile } = require("node:child_process");
const run = require("node:util").promisify(execFile);
const assert = require("node:assert/strict");
const site = "khaled-ai-intake";
const base = `https://${site}.web.app`;
const refs = (html) => [...html.matchAll(/["'](\/assets\/[^"']+\.(?:js|css))["']/g)].map(m => m[1]);
const append = (root, name) => path.join(root, name.replace(/^\//, ""));
async function cliApi() {
  const cliPath = fs.realpathSync((await run("which", ["firebase"])).stdout.trim());
  const lib = path.resolve(path.dirname(cliPath), "../..");
  const auth = require(lib + "/lib/auth");
  const { requireAuth } = require(lib + "/lib/requireAuth");
  await requireAuth({ project:site, nonInteractive:true, ...auth.getGlobalDefaultAccount() });
  const { getChannel } = require(lib + "/lib/hosting/api");
  const { Client } = require(lib + "/lib/apiv2");
  return { getChannel, Client, rules:require(lib + "/lib/gcp/rules") };
}
async function main() {
  const { getChannel, Client, rules } = await cliApi();
  const current = (await getChannel("-", site, "live")).release.version.name;
  if (process.argv[2] === "--check") {
    assert.equal(current, JSON.parse(fs.readFileSync(path.join(process.argv[3], "baseline.json"))).version);
    console.log("Baseline unchanged.");
    return;
  }
  const build = path.resolve(process.argv[2] || "dist");
  const target = process.argv[3] || fs.mkdtempSync(path.join(os.tmpdir(), "intake-admin-release."));
  const release = (await rules.listAllReleases(site)).find(r => r.name.endsWith("/releases/cloud.firestore"));
  assert(release, "No deployed Firestore rules");
  const ruleText = (await rules.getRulesetContent(release.rulesetName)).map(r => r.content).join("\n");
  for (const needle of ["match /content_studio/current", "match /content_studio_reviews/{id}", "match /intake_submissions/", "site_request_sent"]) {
    assert(ruleText.includes(needle), "Live rules missing " + needle);
  }
  const api = new Client({ urlPrefix:"https://firebasehosting.googleapis.com", apiVersion:"v1beta1" });
  const version = (await api.get("/" + current)).body;
  const files = [];
  for (let token; ; ) {
    const r = (await api.get("/" + current + "/files", { queryParams:{pageSize:1000,...(token && {pageToken:token})} })).body;
    files.push(...r.files); token = r.nextPageToken;
    if (!token) break;
  }
  const dir = path.join(target, "public-release");
  fs.mkdirSync(dir, {recursive:true});
  const jobs = files.map(({path:name}) => name);
  await Promise.all(Array.from({length: 10}, async () => {
    for (let name; (name = jobs.shift()); ) {
      assert(!name.split("/").includes(".."));
      const pathname = append(dir, name);
      fs.mkdirSync(path.dirname(pathname), {recursive:true});
      const {stdout: bytes} = await run("curl", ["-fsS","--retry","2","--max-time","20",base + "/" + name.replace(/^\//,"")], {encoding:"buffer", maxBuffer:32*1024*1024});
      assert(name.endsWith(".html") || !/^\s*<!doctype html/i.test(bytes.subarray(0,80).toString()), `Invalid response for ${name}`);
      fs.writeFileSync(pathname, bytes);
    }
  }));
  assert.equal((await getChannel("-", site, "live")).release.version.name, current, "Live version changed during staging");
  const releaseHtml = path.join(dir,"admin-shell.html");
  let html = fs.readFileSync(releaseHtml, "utf8");
  const old = refs(html), next = refs(fs.readFileSync(path.join(build,"index.html"), "utf8"));
  assert.equal(old.length,2); assert.equal(next.length,2);
  for (const [i, name] of next.entries()) {
    assert.equal(path.extname(name),path.extname(old[i]));
    html = html.replace(old[i],name);
    fs.copyFileSync(append(build,name),append(dir,name));
  }
  for (const chunk of fs.readdirSync(path.join(build,"assets")).filter(v => v.startsWith("ContentStudio-"))) {
    fs.copyFileSync(path.join(build,"assets",chunk),path.join(dir,"assets",chunk));
  }
  fs.writeFileSync(releaseHtml,html);
  const appVersion = path.join(dir,"app-version.json");
  const v = JSON.parse(fs.readFileSync(appVersion,"utf8"));
  v.version = "admin-" + crypto.createHash("sha256").update(html).digest("hex").slice(0,16);
  fs.writeFileSync(appVersion,JSON.stringify(v)+"\n");
  const config = {site, public:"public-release", ignore:[]};
  for (const [key,value] of Object.entries(version.config)) {
    const from = x => x.glob ? {source:x.glob} : {regex:x.regex};
    if(key==="rewrites") config[key] = value.map(x=>({...from(x),destination:x.path}));
    else if(key==="headers") config[key] = value.map(x=>({...from(x),headers:Object.entries(x.headers).map(([key,value])=>({key,value}))}));
    else if(key==="redirects") config[key] = value.map(x=>({...from(x),destination:x.location,type:x.statusCode}));
    else if(key==="cleanUrls" || key==="trailingSlash") config[key] = value;
    else throw Error("Unhandled live config key: "+key);
  }
  assert(config.rewrites.some(r => r.source === "/admin/**" && r.destination === "/admin-shell.html"));
  fs.writeFileSync(path.join(target,"firebase.json"),JSON.stringify({hosting:config},null,2));
  const publicHtml = fs.readFileSync(path.join(dir,"index.html"));
  const hash = p => crypto.createHash("sha256").update(fs.readFileSync(append(dir,p))).digest("hex");
  fs.writeFileSync(path.join(target,"baseline.json"),JSON.stringify({version:current,publicAssets:Object.fromEntries(["index.html",...refs(publicHtml.toString())].map(p=>[p,hash(p)]))}));
  console.log("Staged admin-only release:", target);
}
main().catch(e=>{ console.error(e.message); process.exitCode=1; });
