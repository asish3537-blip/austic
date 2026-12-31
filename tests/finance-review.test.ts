import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {reviewOrder,financeCsv} from "../lib/finance-review";
const day={
 orderNumber:"PS-1",scheduledFor:new Date("2026-12-26T18:30:00Z"),subscriptionId:"plan",status:"DELIVERED",
 policySnapshot:{platformFeePaise:950,customerDeliveryPaise:1450,kitchenDeliveryPaise:1450},
 subtotal:150,totalAmount:164.50,taxAmount:0,discountAmount:0,kitchen:{name:"=1+1"},delivery:{agent:{user:{name:"Fixture"}}},
 payments:[{provider:"razorpay",capturedAt:new Date(),idempotencyKey:null,weeklyPayment:{providerOrderRef:"razorpay:live:order_fixture"},amount:114.5,sourceRefund:null}],
 walletEntries:[{direction:"DEBIT",reference:"subscription:plan:order:1",amount:50},{direction:"CREDIT",reference:"group-saving:1",amount:2}],
 earnings:[{beneficiaryRole:"MOTHER",payoutId:"reserved",status:"AVAILABLE",netAmount:122.5},{beneficiaryRole:"DELIVERY_AGENT",payoutId:null,status:"PAID",netAmount:29}],
 ledgerEntries:[]};
test("historical delivery contributions are not added again, reserved is a subset of payable",()=>{
 const row=reviewOrder(day);
 assert.equal(row.funded,16450);assert.equal(row.difference,0);assert.equal(row.gross,950);
 assert.equal(row.day,"2026-12-27");assert.equal(row.walletChange,-4800);
 assert.equal(row.kitchenPayable,12250);assert.equal(row.reserved,12250);assert.equal(row.riderPayable,0);
 assert.match(financeCsv([row]),/"'=1\+1"/);
});
test("pending refunds and test receipts are not recognized as processed money",()=>{
 const row=reviewOrder({...day,payments:[{...day.payments[0],sourceRefund:{status:"PENDING",amountPaise:1200}}]});
 assert.equal(row.refunded,0);assert.equal(row.outstanding,1200);assert.equal(row.gross,null);
 const testRow=reviewOrder({...day,payments:[{...day.payments[0],weeklyPayment:{providerOrderRef:"razorpay:test:order_fixture"}}]});
 assert.equal(testRow.gateway,0);assert.equal(testRow.gross,null);
});
test("a dispute is a review hold and not a second refund or earned platform fee",()=>{
 const row=reviewOrder({...day,ledgerEntries:[{amount:0,reference:"dispute:disp_fixture:open"}]});
 assert.equal(row.refunded,0);
 assert.equal(row.disputeReview,"Required");
 assert.equal(row.gross,null);
});

test("annual statement keeps wide financial tables within keyboard-accessible scroll containers",()=>{
 const source=readFileSync("components/platform-statement.tsx","utf8");
 assert.equal((source.match(/className="console-table-wrap" role="region" aria-label="[^"]+" tabIndex=\{0\}><table className="console-table"/g)??[]).length,2);
});
