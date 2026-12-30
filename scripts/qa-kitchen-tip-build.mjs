import assert from "node:assert/strict";
import {execFileSync,spawn} from "node:child_process";
import {mkdtempSync,mkdirSync,chownSync,chmodSync} from "node:fs";
import {createRequire} from "node:module";
import {pathToFileURL} from "node:url";
import {randomBytes} from "node:crypto";
import {join} from "node:path";
const env=process.env;
assert.equal(env.VERCEL_ENV,"preview");
assert.equal(env.VERCEL_PROJECT_ID,"prj_rim1WSvdhDbQfQtki84kvQeyalX0");
assert.equal(env.VERCEL_GIT_COMMIT_REF,"qa/mother-tip-provider-20261230");
assert.match(env.RAZORPAY_KEY_ID??"",/^rzp_test_[A-Za-z0-9]+$/);
assert.ok(env.RAZORPAY_KEY_SECRET && env.RAZORPAY_WEBHOOK_SECRET,"Test credentials missing");
const dir=mkdtempSync("/tmp/paustik-tip-qa-");
execFileSync("npm",["install","--no-audit","--no-fund","@embedded-postgres/linux-x64@latest"],{cwd:dir,stdio:"inherit"});
const req=createRequire(join(dir,"package.json"));
const {initdb,postgres}=await import(pathToFileURL(req.resolve("@embedded-postgres/linux-x64")).href);
const pg=createRequire(import.meta.resolve("@prisma/adapter-pg"))("pg");
const data=join(dir,"db");
mkdirSync(data);
const root=process.getuid?.()===0;
if(root){chmodSync(dir,0o755);chownSync(data,65534,65534);}
for(const f of [initdb,postgres])chmodSync(f,0o755);
const opts={cwd:dir,stdio:"inherit",...(root?{uid:65534,gid:65534}:{})};
execFileSync(initdb,["-D",data,"-U","test","-A","trust","--locale=C","-E","UTF8"],opts);
const port=5568;
const server=spawn(postgres,["-D",data,"-h","127.0.0.1","-p",String(port),"-c","timezone=UTC","-c","log_min_error_statement=panic"],opts);
try{
 let ready=false;
 for(let i=0;i<80;i++){
  await new Promise(r=>setTimeout(r,150));
  const c=new pg.Client({host:"127.0.0.1",port,user:"test",database:"postgres"});
  try{await c.connect();await c.query("create database kitchen_tips_test");ready=true;await c.end();break;}catch{await c.end().catch(()=>{});}
 }
 assert.ok(ready,"isolated PostgreSQL failed");
 // Explicit allowlist: no Vercel/Neon production URL or unrelated credentials.
 const isolated={PATH:env.PATH,HOME:dir,NODE_ENV:"test",PAUSTIK_LOCAL_POSTGRES:"true",DATABASE_URL:"postgresql://test@127.0.0.1:"+port+"/kitchen_tips_test?sslmode=disable&schema=paustik_marketplace",MOTHER_TIPS_TEST_ENABLED:"true",MOTHER_TIP_UPI_ENCRYPTION_KEY:randomBytes(32).toString("hex"),RAZORPAY_KEY_ID:env.RAZORPAY_KEY_ID,RAZORPAY_KEY_SECRET:env.RAZORPAY_KEY_SECRET,RAZORPAY_WEBHOOK_SECRET:env.RAZORPAY_WEBHOOK_SECRET};
 execFileSync(process.execPath,["node_modules/prisma/build/index.js","migrate","deploy"],{env:isolated,stdio:"inherit"});
 execFileSync(process.execPath,["--import","tsx","scripts/qa-kitchen-tip-provider.ts"],{env:isolated,stdio:"inherit"});
}finally{server.kill("SIGINT");}
