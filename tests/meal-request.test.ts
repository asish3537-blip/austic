import test from "node:test";
import assert from "node:assert/strict";
import {quoteMealRequest} from "../lib/combined-cart-pricing";
import {kitchenDemand,openPayment,captureDecision} from "../lib/meal-request";
import {planCombinedSourceRefund,validateCombinedSourceRefund} from "../lib/combined-cart-payment";
import {weeklyRequestAllowed,amountQr,manualConfig} from "../lib/manual-upi";

const line=(key:string,day=1)=>({key,kind:"meal" as const,kitchenId:"k",addressId:"a",
  scheduledFor:new Date(Date.UTC(2027,0,day,7)),quantity:1,unitFoodPaise:10000,
  distanceMeters:4000,configuredDeliveryPaise:null});
const opts={firstOrderEligible:false};
const quote=quoteMealRequest([line("a"),line("b"),{...line("c",2),planId:"p"}],opts);
const request={quote,revision:"v1",approvals:new Map([["k","v1"]]),status:"REQUESTED" as const,expiresAt:100};

test("food, delivery and platform conserve paise across one-time, plan and mixed trips",()=>{
 assert.equal(quote.subtotalPaise,30000);
 assert.deepEqual(quote.groups.map(g=>g.deliveryPaise),[1900,1900]);
 assert.equal(quote.platformPaise,900);
 assert.equal(quote.totalPaise,34700);
 assert.equal(quoteMealRequest([line("a")],opts).totalPaise,12600);
 const week=quoteMealRequest(Array.from({length:7},(_,i)=>({...line(String(i),i+1),planId:"p"})),opts);
 assert.equal(week.groups.length,7);
 assert.equal(week.groups.reduce((n,g)=>n+g.platformPaise,0),900);
 for(const patch of [{addressId:"b"},{kitchenId:"k2"},{scheduledFor:new Date(Date.UTC(2027,0,1,8))}]){
  const q=quoteMealRequest([line("a"),{...line("b"),...patch}],opts);
  assert.equal(q.groups.length,2);
  if("kitchenId" in patch)assert.throws(()=>openPayment({...request,quote:q},1));
 }
});
test("kitchen planning does not authorize cooking or payment",()=>{
 const pending={...request,approvals:new Map<string,string>()};
 assert.throws(()=>openPayment(pending,1));
 assert.throws(()=>openPayment(request,100));
 assert.deepEqual(kitchenDemand(pending,"other",1),[]);
 assert.equal(kitchenDemand(pending,"k",1)[0].meals[0].confirmed,0);
 assert.equal(kitchenDemand(pending,"k",1)[0].meals[0].requested,1);
 assert.equal(kitchenDemand({...request,status:"PAID"},"k",101)[0].meals[0].confirmed,1);
});
test("reject failure, underpayment, double payment, late capture and stock conflict",()=>{
 const attempt={...openPayment(request,1),providerOrderId:"order_a",capturedPaymentId:null,revision:"v1"};
 const receipt={order_id:"order_a",id:"pay_a",amount:34700,currency:"INR",status:"captured",captured:true};
 const paying={...request,status:"PAYING" as const};
 for(const change of [{status:"failed"},{amount:34699},{order_id:"order_b"}])
  assert.throws(()=>captureDecision(paying,2,attempt,{...receipt,...change},0,true));
 assert.throws(()=>openPayment(paying,2));
 assert.equal(captureDecision(paying,2,attempt,receipt,0,true),"CONFIRM");
 assert.equal(captureDecision(paying,100,attempt,receipt,0,true),"REVIEW");
 assert.equal(captureDecision(paying,2,attempt,receipt,0,false),"REVIEW");
 const paid={...attempt,capturedPaymentId:"pay_a"};
 assert.equal(captureDecision({...request,status:"PAID"},200,paid,receipt,0,false),"DUPLICATE");
 assert.throws(()=>captureDecision(paying,2,paid,{...receipt,id:"pay_b"},0,true));
});
test("discount, wallet and source refund reconcile",()=>{
 const q=quoteMealRequest([line("a"),line("b",2)],{...opts,availableCreditPaise:2333,discount:{basis:"food",paise:101}});
 const a={...openPayment({...request,quote:q},1),providerOrderId:"order_a",capturedPaymentId:"pay_a"};
 const refunds=q.groups.map(g=>planCombinedSourceRefund(a,g.key,0));
 assert.equal(refunds.reduce((n,r)=>n+r.walletPaise,0),2333);
 assert.equal(refunds.reduce((n,r)=>n+r.gatewayPaise,0),20000+3800+900-101-2333);
 const evidence={id:"rfnd_a",payment_id:"pay_a",amount:refunds[0].gatewayPaise,currency:"INR",status:"processed"};
 assert.equal(validateCombinedSourceRefund(refunds[0],evidence,"rfnd_a").duplicate,true);
});
test("weekly cap and exact amount",()=>{
 const limit=manualConfig({MANUAL_UPI_ENABLED:"true",MANUAL_UPI_MAX_PAISE:"1000000",MANUAL_UPI_ENCRYPTION_KEY:"a".repeat(64)})!.limit;
 assert.deepEqual([499999,500000,500001].map(n=>weeklyRequestAllowed(n,limit)),[true,true,false]);
 assert.equal(weeklyRequestAllowed(500000,499999),false);
 for(const n of [499999,500000])assert.equal(new URL(amountQr("synthetic@test",n)).searchParams.get("am"),(n/100).toFixed(2));
});


test("mixed Pantry, meals and plans use one quote, one platform cap and exact payment",()=>{
 const a=line("one"),b={...line("two"),kind:"product" as const,unitFoodPaise:9900},c={...line("three"),unitFoodPaise:12000},d={...line("four",2),kind:"product" as const,unitFoodPaise:9700};
 const q=quoteMealRequest([{...a,unitFoodPaise:10800},b,c,d],opts);
 assert.equal(q.subtotalPaise,42400);assert.equal(q.groups.length,2);assert.equal(q.groups[0].lines.length,3);assert.equal(q.platformPaise,900);
 const plan=openPayment({...request,quote:q},1);assert.equal(plan.gatewayPaise,q.amountDuePaise);assert.equal(plan.allocations.length,2);
 const weekly=quoteMealRequest([{...a,planId:"week"},{...line("w2",2),planId:"week"},{...line("w3",3),planId:"week"},b],opts);
 assert.equal(weekly.groups.length,3);assert.equal(weekly.platformPaise,900);
 const separate=quoteMealRequest([a,{...b,kitchenId:"other"}],opts);assert.equal(separate.groups.length,2);
 assert.throws(()=>quoteMealRequest([a,{...b,quantity:5}],opts));
});
