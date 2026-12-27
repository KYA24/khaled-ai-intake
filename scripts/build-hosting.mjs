import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import * as fs from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
const root=fileURLToPath(new URL("..",import.meta.url));
const stage=fs.mkdtempSync(join(root,".hosting-stage-"));
const combined=join(stage,"combined");
function copy(dir,base,app){
 for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
  const src=join(dir,entry.name);
  if(entry.isDirectory()){copy(src,base,app);continue;}
  if(!entry.isFile())throw Error("Unexpected output: "+src);
  let name=relative(base,src);
  if(app==="admin" && name==="index.html")name="admin-shell.html";
  if(["app-version.json","admin-app-version.json"].includes(name))continue;
  const dest=join(combined,name),data=fs.readFileSync(src);
  if(fs.existsSync(dest)){
   if(!data.equals(fs.readFileSync(dest)))throw Error("Conflicting Hosting asset: "+name);
   continue;
  }
  fs.mkdirSync(dirname(dest),{recursive:true});fs.writeFileSync(dest,data);
 }
}
try{
 for(const app of ["customer","admin"]){
  const cwd=join(root,app),out=join(stage,app);
  const env=[".env.local",".env.production.local",".env.production",".env"].map(x=>join(cwd,x)).filter(fs.existsSync).map(x=>fs.readFileSync(x,"utf8")).join("\n");
  for(const key of ["VITE_FIREBASE_API_KEY","VITE_FIREBASE_PROJECT_ID"]){
   if(!process.env[key]&&!new RegExp("^"+key+"\\s*=\\s*[^\\s#]+","m").test(env))throw Error(app+": configure "+key);
  }
  execFileSync("npm",["run","build","--","--outDir",out],{cwd,stdio:"inherit"});
  copy(out,out,app);
 }
 const hash=createHash("sha256");
 for(const page of ["index.html","admin-shell.html"]){
  const html=fs.readFileSync(join(combined,page),"utf8");
  const assets=[...html.matchAll(/["'](\/assets\/[^"']+\.(?:js|css))["']/g)].map(x=>x[1]);
  if(assets.length<2)throw Error("Missing assets: "+page);
  for(const asset of assets)hash.update(fs.readFileSync(join(combined,asset.slice(1))));
  hash.update(html);
 }
 const version=JSON.stringify({version:"unified-"+hash.digest("hex").slice(0,16)})+"\n";
 for(const name of ["app-version.json","admin-app-version.json"])fs.writeFileSync(join(combined,name),version);
 const dest=join(root,"dist-hosting"),old=join(stage,"previous");
 if(fs.existsSync(dest))fs.renameSync(dest,old);
 try{fs.renameSync(combined,dest);}catch(error){if(fs.existsSync(old))fs.renameSync(old,dest);throw error;}
 console.log("Combined Hosting output: dist-hosting/");
}finally{fs.rmSync(stage,{recursive:true,force:true});}
