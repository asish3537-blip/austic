import test from "node:test";
import assert from "node:assert/strict";
import {checkoutFunds} from "../lib/pilot-wallet";
import type {Prisma} from "../app/generated/prisma/client";

test("live checkout keeps pilot credit and prior test captures out of spendable funds",async t=>{
 const prev=process.env.RAZORPAY_KEY_ID;
 t.after(()=>{if(prev===undefined) delete process.env.RAZORPAY_KEY_ID; else process.env.RAZORPAY_KEY_ID=prev});
 process.env.RAZORPAY_KEY_ID="rzp_live_fixture";
 for(const [credit,testPayment] of [[true,false],[false,true],[false,false]]){
  const tx={asapShipment:{findMany:async()=>[]},walletLedgerEntry:{findFirst:async()=>credit,aggregate:async({where}:{where:{direction:string}})=>{
    assert.ok(!credit&&!testPayment);return {_sum:{amount:where.direction==="CREDIT"?100:20}};
  }},payment:{findFirst:async()=>testPayment}};
  assert.deepEqual(await checkoutFunds(tx as unknown as Prisma.TransactionClient,"a"),credit||testPayment?{review:true,available:0}:{review:false,available:80});
 }
});

import {estimateDelivery} from "../lib/route-economics";
const plan=(km:number,discount=0,cost=0)=>estimateDelivery([99,km,9,2,3,5,5,2,5,5,discount,cost,0,30,26,11])!;
test("admin planning splits gross fees and keeps the rider bonus separate",()=>{
 const x=plan(2);
 assert.equal(x.bill,113);assert.equal(x.kitchen,92.05);assert.equal(x.rider,9);assert.equal(x.gross,11.95);
 assert.equal(plan(2.5).rider,10.5);assert.equal(plan(5).rider,18);assert.equal(plan(6).rider,22.05);
 assert.equal(plan(6).premium,1.05);assert.equal(plan(6).gross,11.95);
 assert.equal(x.monthly,9321);assert.equal(x.year,111852);
});
test("free delivery and processing reduce contribution without reducing rider pay",()=>{
 const x=plan(2,9,2);assert.equal(x.rider,9);assert.equal(x.bill,104);assert.equal(x.unit,0.95);assert.equal(x.gap,10.05);
 assert.equal(plan(-1),null);assert.equal(plan(3,999),null);
});
