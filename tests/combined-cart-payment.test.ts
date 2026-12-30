import assert from "node:assert/strict";
import test from "node:test";
import { createHmac } from "node:crypto";
import { planCombinedPayment,validateCombinedCapture,planCombinedSourceRefund,validateCombinedSourceRefund,type FundingGroup } from "../lib/combined-cart-payment";
import { validRazorpaySignature } from "../lib/razorpay-signature";

const groups:FundingGroup[]=[
 {key:"delivery1",totalPaise:13500,walletAppliedPaise:1300,amountDuePaise:12200,state:"UNPAID"},
 {key:"delivery2",totalPaise:9500,walletAppliedPaise:700,amountDuePaise:8800,state:"UNPAID"},
 {key:"delivery3",totalPaise:100,walletAppliedPaise:100,amountDuePaise:0,state:"UNPAID"},
];
const plan=()=>planCombinedPayment(groups,{kind:"total"});
const attempt=()=>({...plan(),providerOrderId:"order_Fixture1",capturedPaymentId:null});
const receipt=()=>({id:"pay_Fixture1",order_id:"order_Fixture1",amount:21000,currency:"INR",status:"captured",captured:true});

test("one total charge balances every delivery and wallet-only group",()=>{
 const p=plan();
 assert.equal(p.gatewayPaise,21000);
 assert.equal(p.walletPaise,2100);
 assert.equal(p.totalPaise,23100);
 assert.equal(p.allocations.length,3);
});
test("split charges only the chosen group; single delivery uses total pay",()=>{
 assert.equal(planCombinedPayment(groups,{kind:"group",key:"delivery2"}).gatewayPaise,8800);
 assert.equal(planCombinedPayment(groups,{kind:"group",key:"delivery3"}).gatewayPaise,0);
 assert.throws(()=>planCombinedPayment(groups.slice(0,1),{kind:"group",key:"delivery1"}),/single delivery/);
 assert.throws(()=>planCombinedPayment(groups,{kind:"group",key:"unknown"}),/No unpaid/);
});
test("in-flight or captured obligations cannot be charged again",()=>{
 const withPending=groups.map((g,i)=>({...g,state:i===0?"PENDING" as const:g.state}));
 assert.throws(()=>planCombinedPayment(withPending,{kind:"total"}),/already in progress/);
 assert.throws(()=>planCombinedPayment(withPending,{kind:"group",key:"delivery2"}),/already in progress/);
 const partiallyPaid=groups.map((g,i)=>({...g,state:i===0?"CAPTURED" as const:g.state}));
 assert.equal(planCombinedPayment(partiallyPaid,{kind:"total"}).gatewayPaise,8800);
 assert.throws(()=>planCombinedPayment(partiallyPaid,{kind:"group",key:"delivery1"}),/No unpaid/);
});
test("reject duplicate groups and unbalanced paise",()=>{
 assert.throws(()=>planCombinedPayment([...groups,groups[0]],{kind:"total"}),/Invalid checkout groups/);
 assert.throws(()=>planCombinedPayment([{...groups[0],amountDuePaise:1}],{kind:"total"}),/does not balance/);
});
test("synthetic signed capture matches exact provider order, INR and amount",()=>{
 const r=receipt(),secret="isolated-fixture-not-a-provider-key",body=JSON.stringify(r);
 const sig=createHmac("sha256",secret).update(body).digest("hex");
 assert.equal(validRazorpaySignature(body,sig,secret),true);
 assert.equal(validRazorpaySignature(body+" ",sig,secret),false);
 assert.equal(validateCombinedCapture(attempt(),r).duplicate,false);
 assert.equal(validateCombinedCapture({...attempt(),capturedPaymentId:r.id},r).duplicate,true);
 for(const invalid of [{amount:20999},{order_id:"order_Other"},{currency:"USD"},{status:"authorized"},{captured:false},{id:"other"}]){
  assert.throws(()=>validateCombinedCapture(attempt(),{...r,...invalid}),/does not match/);
 }
 assert.throws(()=>validateCombinedCapture({...attempt(),capturedPaymentId:"pay_Other"},r),/Conflicting/);
 assert.throws(()=>validateCombinedCapture({...attempt(),gatewayPaise:1},r),/unbalanced/);
});
test("source refunds return only each delivery's allocated gateway and wallet amounts",()=>{
 const a={...attempt(),capturedPaymentId:receipt().id};
 const all=a.allocations.map(g=>planCombinedSourceRefund(a,g.key,0));
 assert.equal(all.reduce((sum,r)=>sum+r.gatewayPaise,0),21000);
 assert.equal(all.reduce((sum,r)=>sum+r.walletPaise,0),2100);
 const r=planCombinedSourceRefund(a,"delivery1",2000);
 assert.deepEqual([r.gatewayPaise,r.walletPaise,r.feePaise],[10200,1300,2000]);
 assert.equal(planCombinedSourceRefund(a,"delivery3",0).gatewayPaise,0);
 assert.throws(()=>planCombinedSourceRefund(attempt(),"delivery1",0),/not verified/);
 assert.throws(()=>planCombinedSourceRefund(a,"unknown",0),/Unknown delivery/);
});
test("provider refund must be processed, for the original capture, exact allocated amount; repeats reconcile",()=>{
 const a={...attempt(),capturedPaymentId:receipt().id};
 const intent=planCombinedSourceRefund(a,"delivery2",0);
 const r={id:"rfnd_Fixture1",payment_id:receipt().id,amount:8800,currency:"INR",status:"processed"};
 assert.equal(validateCombinedSourceRefund(intent,r,null).duplicate,false);
 assert.equal(validateCombinedSourceRefund(intent,r,r.id).duplicate,true);
 for(const invalid of [{payment_id:"pay_Other"},{amount:8801},{currency:"USD"},{status:"pending"},{id:"invalid"}]){
  assert.throws(()=>validateCombinedSourceRefund(intent,{...r,...invalid},null),/does not match/);
 }
 assert.throws(()=>validateCombinedSourceRefund(intent,r,"rfnd_Other"),/Conflicting/);
});
