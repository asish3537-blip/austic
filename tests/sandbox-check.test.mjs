import test from "node:test";
import assert from "node:assert/strict";
import {checkSandbox} from "../scripts/razorpayx-test-check.mjs";
const env={RAZORPAYX_KEY_ID:"rzp_test_fixture",RAZORPAYX_KEY_SECRET:"private-fixture",RAZORPAYX_TEST_MODE:"true",RAZORPAYX_ACCOUNT_NUMBER:"123456"};
test("sandbox probe blocks live, hosted and transfer-enabled configurations before networking",async()=>{
 let sent=0;
 for(const diff of [{RAZORPAYX_KEY_ID:"rzp_live_fixture"},{VERCEL_ENV:"preview"},{RAZORPAYX_PAYOUTS_ENABLED:"true"},{RAZORPAYX_TEST_MODE:"false"},{RAZORPAYX_ACCOUNT_NUMBER:undefined}]){
  await assert.rejects(checkSandbox({...env,...diff},()=>sent++),/Isolated/);
 }
 assert.equal(sent,0);
});
test("sandbox probe reads only provider collections and suppresses error details",async()=>{
 const paths=[];
 await checkSandbox(env,async(url,opts)=>{
  assert.equal(opts.method,"GET");assert.equal(opts.redirect,"error");assert.equal(url.origin,"https://api.razorpay.com");
  assert.equal(url.searchParams.get("count"),"1");paths.push(url.pathname);
  return Response.json({items:[]});
 });
 assert.deepEqual(paths,["/v1/contacts","/v1/fund_accounts","/v1/payouts"]);
 await assert.rejects(checkSandbox(env,()=>{throw Error("private-fixture")}),{message:"contacts test access could not be verified"});
});
