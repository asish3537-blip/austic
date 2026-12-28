import test from "node:test";
import assert from "node:assert/strict";
import {allocateOrderCommission,commissionEligible,orderCommissionPolicy,hasOrderCommission} from "../lib/order-commission";
import {summarizeEarnings} from "../lib/weekly-payout-policy";
import {retainedValue} from "../lib/settlement";
import {reviewOrder} from "../lib/finance-review";

test("₹100 order earns ₹5 once, funded proportionally by kitchen and rider, no customer surcharge",()=>{
 const a=allocateOrderCommission(10000,6000,2000);
 assert.deepEqual(a,{targetPaise:500,chargedPaise:500,kitchenPaise:375,riderPaise:125,shortfallPaise:0,kitchenNetPaise:5625,riderNetPaise:1875});
 assert.equal(retainedValue(100,0,56.25,18.75)!-retainedValue(100,0,60,20)!,5);
 assert.deepEqual(summarizeEarnings([{grossAmount:70,commissionAmount:13.75,netAmount:56.25},{grossAmount:20,commissionAmount:1.25,netAmount:18.75}]),{gross:9000,commission:1500,net:7500});
});
test("rounding and each partner deduction conserve every paise; insufficient partner balance never creates negative earnings",()=>{
 for(let total=0;total<2000;total+=17)for(let kitchen=0;kitchen<100;kitchen+=7)for(let rider=0;rider<100;rider+=9){
   const a=allocateOrderCommission(total,kitchen,rider);
   assert.equal(a.targetPaise,Math.round(total/20));
   assert.equal(a.kitchenPaise+a.riderPaise,a.chargedPaise);
   assert.equal(a.chargedPaise+a.shortfallPaise,a.targetPaise);
   assert.equal(a.kitchenNetPaise+a.kitchenPaise,kitchen);
   assert.equal(a.riderNetPaise+a.riderPaise,rider);
   assert.ok(a.kitchenNetPaise>=0&&a.riderNetPaise>=0);
 }
 const short=allocateOrderCommission(10000,100,200);
 assert.equal(short.chargedPaise,300);assert.equal(short.shortfallPaise,200);
 assert.throws(()=>allocateOrderCommission(-1,500,500));
 assert.throws(()=>allocateOrderCommission(10000,0.5,500));
});
test("only new, paid, completed INR orders are eligible; no retroactive, test or disputed commissions",()=>{
 const order={status:"DELIVERED",paymentStatus:"CAPTURED",currency:"INR",orderNumber:"PS-1",policySnapshot:orderCommissionPolicy};
 assert.equal(commissionEligible(order),true);
 for(const change of [{status:"OUT_FOR_DELIVERY"},{status:"CANCELLED"},{paymentStatus:"PENDING"},{paymentStatus:"REFUNDED"},{currency:"USD"},{orderNumber:"TEST-1"},{policySnapshot:{}}])assert.equal(commissionEligible({...order,...change}),false);
 assert.equal(commissionEligible(order,true),false);
 assert.equal(hasOrderCommission({postDeliveryCommissionBps:1000}),false);
});
test("reconciliation includes additional commission only once, and excludes it from recognized fees when disputed",()=>{
 const fixture={
  orderNumber:"PS-1",scheduledFor:new Date("2026-12-28"),subscriptionId:null,status:"DELIVERED",
  policySnapshot:{...orderCommissionPolicy,platformFeePaise:500},subtotal:80,totalAmount:100,taxAmount:0,discountAmount:0,
  kitchen:{name:"Fixture"},delivery:{agent:{user:{name:"Rider"}}},
  payments:[{provider:"razorpay",capturedAt:new Date(),idempotencyKey:"razorpay:live:order_fixture",weeklyPayment:null,amount:100,sourceRefund:null}],
  walletEntries:[],earnings:[{beneficiaryRole:"MOTHER",payoutId:null,status:"PENDING",netAmount:56.25,postDeliveryCommissionAmount:3.75},{beneficiaryRole:"DELIVERY_AGENT",payoutId:null,status:"PENDING",netAmount:18.75,postDeliveryCommissionAmount:1.25}],
  ledgerEntries:[{amount:5,reference:"post-delivery-commission:fixture",metadata:{reviewRequired:false}}]
 };
 const row=reviewOrder(fixture);assert.equal(row.total,10000);assert.equal(row.postDeliveryCommission,500);assert.equal(row.gross,1000);assert.equal(row.commissionReview,"");
 const disputed=reviewOrder({...fixture,ledgerEntries:[...fixture.ledgerEntries,{amount:0,reference:"dispute:fixture",metadata:{reviewRequired:false}}]});assert.equal(disputed.gross,null);assert.equal(disputed.postDeliveryCommission,null);
 const missing=reviewOrder({...fixture,ledgerEntries:[]});assert.equal(missing.commissionReview,"Required");assert.equal(missing.gross,null);
});
