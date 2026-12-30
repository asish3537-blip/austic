#!/usr/bin/env bash
set -eu
test "$VERCEL_ENV" = preview
test "$VERCEL_GIT_REPO_SLUG" = austic
node --input-type=module <<'NODE'
const {RAZORPAY_KEY_ID:id,RAZORPAY_KEY_SECRET:secret}=process.env;
if(!/^rzp_test_[a-zA-Z0-9]+$/.test(id)||!secret) throw Error("Test mode required");
const result=await fetch("https://api.razorpay.com/v1/orders?count=1",{redirect:"error",headers:{Authorization:"Basic "+Buffer.from(id+":"+secret).toString("base64")}});
console.log("Razorpay test API authentication HTTP",result.status);
await result.body?.cancel();
NODE
exec env -i PATH="$PATH" HOME=/tmp NODE_ENV=test PAUSTIK_LOCAL_POSTGRES=true DATABASE_URL=postgresql://test@127.0.0.1:5559/paustik_test bash <<'SHELL'
set -eu
node node_modules/prisma/build/index.js generate
mkdir -p /tmp/pgt
cd /tmp/pgt
npm install --no-audit --no-fund @embedded-postgres/linux-x64@17
cd -
node --input-type=module <<'NODE'
import {execFileSync,spawn} from "node:child_process";
import {mkdirSync,chownSync,chmodSync,writeFileSync} from "node:fs";
import {createRequire} from "node:module";
import {pathToFileURL} from "node:url";
const requirePG=createRequire("/tmp/pgt/package.json");
const {initdb,postgres}=await import(pathToFileURL(requirePG.resolve("@embedded-postgres/linux-x64")));
const pg=createRequire(import.meta.resolve("@prisma/adapter-pg"))("pg");
const dir="/tmp/pgt/db";
const opt={cwd:"/tmp/pgt",uid:65534,gid:65534,stdio:"inherit"};
mkdirSync(dir);chownSync(dir,65534,65534);
for(const f of [initdb,postgres])chmodSync(f,0o755);
execFileSync(initdb,["-D",dir,"-U","test","-A","trust","--locale=C","-E","UTF8"],opt);
const server=spawn(postgres,["-D",dir,"-h","127.0.0.1","-p","5559","-c","timezone=UTC","-c","log_min_error_statement=panic"],opt);
try{
 for(let i=0;i<50;i++){
  await new Promise(r=>setTimeout(r,150));
  const c=new pg.Client({host:"127.0.0.1",port:5559,user:"test",database:"postgres"});
  try{await c.connect()}catch{continue}
  await c.query("create database paustik_test");await c.end();break;
 }
 const run=(args)=>execFileSync(process.execPath,args,{stdio:"inherit"});
 run(["node_modules/prisma/build/index.js","migrate","deploy"]);
 const failures=[];
 for(const suite of ["grouped-cart-postgres.integration.mts","delivery-payment-wallet-postgres.integration.mts","coin-rewards-postgres.integration.mts","manual-upi-postgres.integration.mts","wallet-postgres.integration.ts","repeat-and-favourites.integration.mjs","security-release.integration.mjs","weekly-release.integration.mjs","merchant-webhook.integration.mjs"]){
  console.log("QA suite",suite);
  let file="tests/"+suite;
  if(suite.endsWith(".mjs")){
   const fs=await import("node:fs");
   const source=fs.readFileSync(file,"utf8").replaceAll("127.0.0.1:5557","127.0.0.1:5559");
   file="tests/qa-"+suite;writeFileSync(file,source);
  }
  try{run(["--import","tsx",file])}catch{failures.push(suite)}
 }
 console.log("QA failures",JSON.stringify(failures));
 if(failures.length)process.exitCode=1;
}finally{server.kill("SIGINT")}
NODE
SHELL
