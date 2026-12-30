#!/usr/bin/env bash
set -eu
test "$VERCEL_ENV" = preview
test "$VERCEL_GIT_REPO_SLUG" = austic
node --input-type=module <<'NODE'
const {RAZORPAY_KEY_ID:id,RAZORPAY_KEY_SECRET:secret}=process.env;
if(!/^rzp_test_[a-zA-Z0-9]+$/.test(id)||!secret) throw Error("Test mode required");
if(process.env.VERCEL_PROJECT_ID!=="prj_rim1WSvdhDbQfQtki84kvQeyalX0")throw Error("QA only");
async function get(path){
 const r=await fetch("https://api.razorpay.com/v1/"+path,{redirect:"error",headers:{Authorization:"Basic "+Buffer.from(id+":"+secret).toString("base64")}});
 if(!r.ok)throw Error("QA read "+r.status);
 return r.json();
}
const orders=(await get("orders?count=30")).items.filter(o=>o.notes?.qa?.startsWith("paustik-pr172")&&/^qa172_|^paid172_/.test(o.receipt)&&/^order_[A-Za-z0-9]+$/.test(o.id));
for(const o of orders.slice(0,8)){
 const payments=(await get("orders/"+o.id+"/payments")).items;
 for(const p of payments){
 if(!/^pay_[A-Za-z0-9]+$/.test(p.id))continue;
 const refunds=p.amount_refunded?(await get("payments/"+p.id+"/refunds")).items.map(f=>[f.amount,f.status]):[];
 console.log("QA payment",JSON.stringify([new Date(p.created_at*1000).toISOString(),p.method,p.status,p.captured,p.amount,p.amount_refunded,p.error_code,p.error_reason,p.error_step,refunds]));
 }
}

NODE
exec env -i PATH="$PATH" HOME=/tmp NODE_ENV=test PAUSTIK_LOCAL_POSTGRES=true DATABASE_URL=postgresql://test@127.0.0.1:5559/paustik_test bash <<'SHELL'
set -eu
node node_modules/prisma/build/index.js generate
mkdir -p /tmp/pgt
cd /tmp/pgt
npm install --no-audit --no-fund @embedded-postgres/linux-x64@latest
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
 const fs=await import("node:fs");
 const file0="tests/grouped-cart-postgres.integration.mts";
 const raw=fs.readFileSync(file0,"utf8");
 if(!raw.includes(' console.log("PASS real database'))throw Error("fixture");
 fs.writeFileSync(file0,raw.replace(' console.log("PASS real database'," process.env.AUTH_SECRET=randomUUID()+randomUUID();\n const {PATCH:prepare}=await import(\"../app/api/mother/orders/[orderId]/route\");\n const jobs=await import(\"../app/api/delivery/jobs/route\");\n const {PATCH:move}=await import(\"../app/api/delivery/jobs/[deliveryId]/route\");\n const {deliveryHandoverCode:otp}=await import(\"../lib/delivery-handover\");\n const req=(body:object,method=\"PATCH\")=>new Request(\"http://localhost/api/test\",{method,headers:{Origin:\"http://localhost\",\"Content-Type\":\"application/json\"},body:JSON.stringify(body)});\n const ok=async(r:Response)=>{const b=await r.json();assert.equal(r.status,200,JSON.stringify(b.error||r.status));return b};\n // Advance only the disposable fixture into today's dispatch window.\n await db.order.update({where:{id:order.orderId},data:{scheduledFor:new Date()}});\n Object.assign(globalThis,{__isolatedUser:mother});\n for(const status of [\"CONFIRMED\",\"PREPARING\",\"READY_FOR_PICKUP\"])await ok(await prepare(req({status}),{params:Promise.resolve({orderId:order.orderId})}));\n Object.assign(globalThis,{__isolatedUser:rider});\n const offers=await ok(await jobs.GET());\n const offer=offers.available.find((o:any)=>o.orderId===order.orderId);\n assert.ok(offer,\"Missing rider offer\");\n const deliveryId=offer.deliveryId;\n await ok(await jobs.POST(req({deliveryId,expectedPaise:Math.round(offer.estimatedPay*100)},\"POST\")));\n const step=(status:string,code?:string)=>move(req({status,method:\"OTP\",otp:code}),{params:Promise.resolve({deliveryId})});\n await ok(await step(\"GOING_TO_PICKUP\"));\n const {handoverNonce}=await db.delivery.findUniqueOrThrow({where:{id:deliveryId}});\n for(const status of [\"PICKED_UP\",\"DELIVERED\"]){\n  const code=otp(deliveryId+(status===\"PICKED_UP\"?\":pickup\":\"\"),handoverNonce??\"legacy\");\n  const wrong=code===\"000000\"?\"111111\":\"000000\";\n  const denied=await step(status,wrong);assert.ok([400,403,409,422].includes(denied.status),\"Wrong code rejected with \"+denied.status);\n  await ok(await step(status,code));\n  if(status===\"PICKED_UP\")await ok(await step(\"OUT_FOR_DELIVERY\"));\n }\n await ok(await step(\"DELIVERED\",\"000000\"));\n assert.equal(await db.orderEvent.count({where:{orderId:order.orderId,status:\"DELIVERED\"}}),1);\n assert.equal((await db.deliveryAgentProfile.findUniqueOrThrow({where:{id:riderProfile.id}})).completedDeliveries,1);\n assert.equal((await db.delivery.findUniqueOrThrow({where:{id:deliveryId}})).handoverNonce,null);\n assert.equal((await db.order.findUniqueOrThrow({where:{id:order.orderId}})).status,\"DELIVERED\");\n console.log(\"PASS paid checkout through preparation, rider offer, acceptance, invalid and valid pickup and delivery OTP, replay idempotent\");\n Object.assign(globalThis,{__isolatedUser:user});\n"+' console.log("PASS real database'));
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
