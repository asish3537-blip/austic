import {test} from "node:test";
import assert from "node:assert/strict";
import {Prisma} from "../app/generated/prisma/client";
import {recordCash,canFulfil,codProvider,cancelCash} from "../lib/cod";
import {inputHash,priceCheckout} from "../lib/checkout-pricing";

test("Only paid orders or explicitly pending cash orders qualify",()=>{
 for(const [paymentStatus,paymentMode,expected] of [
  ["CAPTURED","online",true],["PENDING","online",false],["PENDING","COD",true],
  ["FAILED","COD",false],["REFUNDED","COD",false]
 ] as const)assert.equal(canFulfil({orderNumber:"PP-1",paymentStatus,policySnapshot:{paymentMode}}),expected);
 assert.equal(canFulfil({paymentStatus:"PENDING",policySnapshot:null}),false);
 assert.equal(canFulfil({orderNumber:"PS-old",paymentStatus:"PENDING",policySnapshot:{paymentMode:"COD"}}),false);
});
test("A quote cannot be switched between COD and online",async()=>{
 const input={target:"product:p:1",food:[107],distanceKm:1,couponCode:""};
 const cash={cod:true,...input};
 for(const [first,second] of [[cash,input],[input,cash]]){
  const tx={checkoutQuote:{findUnique:async()=>({customerId:"c",inputHash:inputHash(first),expiresAt:new Date(Date.now()+60000)})}} as unknown as Prisma.TransactionClient;
  await assert.rejects(priceCheckout(tx,"c",second,"quote"),/changed or expired/);
 }
});
test("Cash receipt requires correct amount, current assignment, full pending balance and a unique handover",async()=>{
 let status="PENDING",provider="razorpay",lines=0,paid=0;
 const payment={findMany:async()=>[{id:"p",amount:new Prisma.Decimal("106.51"),provider,status,currency:"INR"}],
 updateMany:async({where}:{where:Prisma.PaymentWhereInput})=>{
  const expected={id:"d",agent:{userId:"r"},status:"OUT_FOR_DELIVERY"};
  if(JSON.stringify(where.order?.delivery)!==JSON.stringify(expected)||where.status!==status)return {count:0};
  status="CAPTURED";return {count:1};
 }};
 const tx={payment,paymentLedgerEntry:{create:async({data}:{data:Prisma.PaymentLedgerEntryUncheckedCreateInput})=>{
  assert.equal(data.category,"CUSTOMER_CHARGE");assert.equal(data.reference,"cod:d");assert.equal(Number(data.amount),106.51);lines++;
 }},order:{update:async()=>{paid++}}} as unknown as Prisma.TransactionClient;
 const collect=(amount=10651,rider="r")=>recordCash(tx,"o","d",rider,amount);
 await assert.rejects(collect(),/CASH_MISMATCH/);
 provider=codProvider;
 await assert.rejects(collect(10650),/CASH_MISMATCH/);
 await assert.rejects(collect(10651,"another"),/CASH_MISMATCH/);
 assert.equal(lines,0);await collect();await assert.rejects(collect(),/CASH_MISMATCH/);
 assert.equal(lines,1);assert.equal(paid,1);
});
test("Cancelling uncollected COD closes the pending balance without a refund",async()=>{
 let closed=false;
 const tx={payment:{updateMany:async({where}:{where:Prisma.PaymentWhereInput})=>{
  assert.equal(where.provider,codProvider);assert.equal(where.status,"PENDING");return {count:1};
 }},order:{update:async()=>{closed=true}}} as unknown as Prisma.TransactionClient;
 await cancelCash(tx,"o");assert.ok(closed);
});
test("Only a freshly versioned QR plan with a subscription and QR-only flags qualifies",async()=>{
 const {qrPlanPolicy,isQrPlan}=await import("../lib/cod");
 const order={orderNumber:"PS-new",subscriptionId:"normal-plan",paymentStatus:"PENDING",policySnapshot:qrPlanPolicy};
 assert.equal(isQrPlan(order),true);
 assert.equal(canFulfil(order),true);
 assert.equal(canFulfil({...order,subscriptionId:null,policySnapshot:{...qrPlanPolicy,singleMealCodVersion:0}}),false);
 assert.equal(canFulfil({...order,policySnapshot:{...qrPlanPolicy,qrPlanVersion:undefined}}),false);
 assert.equal(canFulfil({...order,policySnapshot:{...qrPlanPolicy,qrOnly:false}}),false);
 assert.equal(canFulfil({...order,policySnapshot:{...qrPlanPolicy,includesMealPlan:false}}),false);
 assert.equal(canFulfil({...order,orderNumber:"PP-new"}),false);
 assert.equal(canFulfil({...order,paymentStatus:"FAILED"}),false);
});
