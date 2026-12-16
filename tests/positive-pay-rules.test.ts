import test from "node:test";
import assert from "node:assert/strict";
import {advanceReservation,earnedPoints,parseInr,refundAllocation,redemptionQuote,reservedForStatus,withdrawalCheck} from "../lib/positive-pay-rules";
import {positivePayTestMode} from "../lib/positive-pay-mode";
test("integer paise and 100 points per rupee",()=>{
  assert.equal(parseInr("100.01"),10001);
  assert.throws(()=>parseInr("0.001"));
  assert.throws(()=>parseInr("-1"));
  assert.throws(()=>parseInr("1e3"));
  assert.deepEqual(redemptionQuote({mealPaise:12000,deliveryPaise:3000,points:10000,cashPaise:10000,requestedPoints:4000,requestedCashPaise:5000}),
    {mealPaise:12000,deliveryPaise:3000,pointsApplied:3000,pointsPaise:3000,walletPaise:5000,gatewayPaise:7000});
  assert.equal(earnedPoints(12345,2),246);
});
test("partial and full source allocation is monotonic and capped",()=>{
 const s={points:1000,walletPaise:5000,gatewayPaise:7000};
 let prev={points:0,walletPaise:0,gatewayPaise:0};
 for(let n=0;n<=13000;n++){
   const a=refundAllocation(s,n);
   assert.equal(a.points+a.walletPaise+a.gatewayPaise,n);
   assert.ok(a.points>=prev.points&&a.walletPaise>=prev.walletPaise&&a.gatewayPaise>=prev.gatewayPaise);
   prev=a;
 }
 assert.deepEqual(prev,s);
 assert.throws(()=>refundAllocation(s,13001));
});
for(const role of ["MOTHER","DELIVERY_AGENT"]){
 test(role+": minimum, balance and failure/reversal boundary tests",()=>{
  const minimumPaise=10000,availablePaise=25000; // fixture only; not production policy
  const check=(amountPaise:number)=>withdrawalCheck({amountPaise,minimumPaise,availablePaise,feePaise:0});
  assert.throws(()=>check(9999),/BELOW_MINIMUM/);
  assert.deepEqual(check(10000),{remainingPaise:15000,reservedPaise:10000});
  assert.throws(()=>check(25001),/INSUFFICIENT_BALANCE/);
  assert.throws(()=>withdrawalCheck({amountPaise:10000,minimumPaise:null,availablePaise,feePaise:0}),/MINIMUM_NOT_CONFIGURED/);
  let state=advanceReservation("PROCESSING","FAILED");
  assert.equal(availablePaise-reservedForStatus(10000,state),25000);
  state=advanceReservation(state,"FAILED");
  assert.equal(availablePaise-reservedForStatus(10000,state),25000);
  state=advanceReservation("PROCESSING","PAID");
  assert.equal(availablePaise-reservedForStatus(10000,state),15000);
  state=advanceReservation(state,"REVERSED");
  assert.equal(availablePaise-reservedForStatus(10000,state),25000);
  state=advanceReservation(state,"PAID");
  assert.equal(availablePaise-reservedForStatus(10000,state),25000);
 });
}
test("test gate fails closed for production, live keys, nonlocal and arbitrary databases",()=>{
 const base={PAUSTIK_POSITIVE_PAY_TEST_ENABLED:"true",PAUSTIK_LOCAL_POSTGRES:"true",DATABASE_URL:"postgresql://test:pass@127.0.0.1:5432/paustik_positive_pay_test",NODE_ENV:"development"};
 assert.equal(positivePayTestMode(base),true);
 for(const change of [{NODE_ENV:"production"},{VERCEL_ENV:"preview"},{RAZORPAY_KEY_ID:"rzp_live_transition"},{DATABASE_URL:"postgresql://test:pass@database.example/paustik_positive_pay_test"},{DATABASE_URL:"postgresql://test:pass@localhost/paustik"},{PAUSTIK_POSITIVE_PAY_TEST_ENABLED:"false"}])assert.equal(positivePayTestMode({...base,...change}),false);
});
