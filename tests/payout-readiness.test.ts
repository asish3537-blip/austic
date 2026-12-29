import test from "node:test";
import assert from "node:assert/strict";
import {payoutTransferEnabled} from "../lib/payout-mode";
import {checkPayoutProvider,type Config} from "../lib/razorpayx-protocol";
const config:Config={id:"rzp_live_FAKE",secret:"fake-secret",account:"12345678",scope:"test",limit:100000,enabled:false};

test("live payouts require explicit switch, dedicated webhook and allowlist attestation",()=>{
 const env={VERCEL_ENV:"production",RAZORPAYX_PAYOUTS_ENABLED:"true"};
 assert.equal(payoutTransferEnabled(env),false);
 assert.equal(payoutTransferEnabled({...env,RAZORPAYX_WEBHOOK_SECRET:"0123456789abcdef"}),false);
 assert.equal(payoutTransferEnabled({...env,RAZORPAYX_IP_ALLOWLIST_VERIFIED:"true"}),false);
 const ready={...env,RAZORPAYX_WEBHOOK_SECRET:"0123456789abcdef",RAZORPAYX_IP_ALLOWLIST_VERIFIED:"true"};
 assert.equal(payoutTransferEnabled(ready),true);
 assert.equal(payoutTransferEnabled({...ready,RAZORPAYX_TEST_MODE:"true"}),false);
 assert.equal(payoutTransferEnabled({...ready,RAZORPAYX_PAYOUTS_ENABLED:"false"}),false);
 assert.equal(payoutTransferEnabled({RAZORPAYX_PAYOUTS_ENABLED:"true",RAZORPAYX_TEST_MODE:"true"}),true);
});

test("readiness probes only authenticated GETs and returns no records or credentials",async()=>{
 const calls:string[]=[];
 const result=await checkPayoutProvider(config,async(url,init)=>{
  assert.equal(init?.method,"GET");assert.equal(init?.body,undefined);assert.equal(init?.redirect,"error");
  const u=new URL(String(url));assert.equal(u.origin,"https://api.razorpay.com");assert.equal(u.searchParams.get("count"),"1");
  calls.push(u.pathname);if(u.pathname==="/v1/payouts")assert.equal(u.searchParams.get("account_number"),config.account);
  return Response.json({items:[{bank:"private data"}]});
 });
 assert.deepEqual(calls.sort(),["/v1/contacts","/v1/fund_accounts","/v1/payouts"]);
 assert.deepEqual(result,{contacts:true,fundAccounts:true,payoutHistory:true,readAccessVerified:true});
 assert.doesNotMatch(JSON.stringify(result),/private data|fake-secret|12345678/);
});
test("provider denial or malformed response cannot report readiness",async()=>{
 const response=await checkPayoutProvider(config,async(url)=>String(url).includes("fund_accounts")?new Response("private",{status:403}):Response.json({items:[]}));
 assert.equal(response.fundAccounts,false);assert.equal(response.readAccessVerified,false);
 const malformed=await checkPayoutProvider(config,async()=>Response.json({status:"ok"}));
 assert.equal(malformed.readAccessVerified,false);
});
