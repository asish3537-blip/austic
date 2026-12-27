import assert from "node:assert/strict";
import test from "node:test";
import {allocateCredit} from "../lib/checkout-allocation";
import {reservationExpired} from "../lib/meal-dispatch-day";
import {cancellationRefundSplit} from "../lib/cancellation-refund-split";
test("full, split, opted-out and exhausted reservations conserve every paise",()=>{
 assert.deepEqual(allocateCredit(99.01,100),{walletApplied:99.01,remaining:0.99,amountDue:0});
 assert.deepEqual(allocateCredit(99.01,100,true),{walletApplied:0,remaining:100,amountDue:99.01});
 assert.deepEqual(allocateCredit(99.01,0),{walletApplied:0,remaining:0,amountDue:99.01});
 assert.deepEqual(allocateCredit(99.01,50.02),{walletApplied:50.02,remaining:0,amountDue:48.99});
 assert.deepEqual(cancellationRefundSplit(5002,4899,500,"source"),{walletPaise:5002,gatewayPaise:4399,totalPaise:9401,feePaise:500});
 for(const n of [-1,Infinity,0.001,NaN])assert.throws(()=>allocateCredit(10,n));
});
test("meal TTL and kitchen deadline use the earlier boundary and exclude product COD",()=>{
 const one={policySnapshot:{reservationMinutes:120},orderedAt:new Date(0),orderNumber:"PS-1",subscriptionId:null,weeklyPaymentDueAt:null};
 assert.equal(reservationExpired(one,new Date(7199999)),false);
 assert.equal(reservationExpired(one,new Date(7200000)),true);
 assert.equal(reservationExpired({...one,orderNumber:"PP-1"},new Date(7200000)),false);
 assert.equal(reservationExpired({...one,subscriptionId:"plan",weeklyPaymentDueAt:new Date(100)},new Date(100)),true);
});

import {createHmac} from "node:crypto";
import {payoutEvent} from "../lib/payout-event";
import {allowedPayoutKey} from "../lib/payout-mode";
test("test payout requires an isolated test ledger, live keys cannot run on preview",()=>{
 const env={RAZORPAYX_TEST_MODE:"true",PAUSTIK_LOCAL_POSTGRES:"true",DATABASE_URL:"postgresql://localhost/fixture_test"};
 assert.ok(allowedPayoutKey("rzp_test_fixture",env));
 for(const overwrite of [{VERCEL_ENV:"production"},{DATABASE_URL:"postgresql://localhost/prod"},{RAZORPAY_KEY_ID:"rzp_live_fixture"}])
   assert.equal(allowedPayoutKey("rzp_test_fixture",{...env,...overwrite}),false);
 assert.equal(allowedPayoutKey("rzp_live_fixture",{VERCEL_ENV:"preview"}),false);
});
test("signed payout callback only identifies a row, rejects tampering, replay carries same ID",()=>{
 const raw=JSON.stringify({event:"payout.processed",payload:{payout:{entity:{reference_id:"123456789abc40008000123456789abc",id:"pout_fixture"}}}});
 const sig=createHmac("sha256","fixture").update(raw).digest("hex");
 const event=()=>payoutEvent(raw,sig,"fixture");
 assert.deepEqual(event(),{id:"12345678-9abc-4000-8000-123456789abc",providerId:"pout_fixture"});
 assert.deepEqual(event(),event());
 assert.throws(()=>payoutEvent(raw+" ",sig,"fixture"),/BAD_SIGNATURE/);
});

test("rollout preserves existing single and weekly payment windows",()=>{
 const old={orderedAt:new Date(0),orderNumber:"PS-old",subscriptionId:null,weeklyPaymentDueAt:null,policySnapshot:{paymentMode:"ONLINE"}};
 assert.equal(reservationExpired(old,new Date(86400000)),false);
 const day={...old,subscriptionId:"legacy",weeklyPaymentDueAt:new Date(90000000)};
 assert.equal(reservationExpired(day,new Date(89999999)),false);
 assert.equal(reservationExpired(day,new Date(90000000)),true);
 assert.equal(reservationExpired({...day,policySnapshot:{reservationMinutes:120}},new Date(7200000)),true);
});
