import test from "node:test";
import assert from "node:assert/strict";
import {checkoutFunds} from "../lib/pilot-wallet";
import {checkWalletQuote, inputHash, priceCheckout, type CheckoutPricing, type PricingInput} from "../lib/checkout-pricing";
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

test("weekly quote binds wallet choice and rejects a change in spendable credit", async () => {
 const input: PricingInput = {skipWallet:true, target:"menus:a,b,c:1:local", food:[99,99,99], distanceKm:1, couponCode:""};
 const payload = {total:340.5, discount:0, walletApplied:0, platformFees:[0,0,0], feeRule:{method:"KITCHEN_FEE_V2"}} as CheckoutPricing;
 const tx = {checkoutQuote:{findUnique:async()=>({
   customerId:"customer", inputHash:inputHash(input), payload, expiresAt:new Date(Date.now()+60_000),
 })}} as unknown as Prisma.TransactionClient;
 assert.equal(await priceCheckout(tx,"customer",input,"quote"),payload);
 const previous=payload.feeRule;payload.feeRule={...previous,method:"STRAIGHT_LINE_DISTANCE"};
 await assert.rejects(priceCheckout(tx,"customer",input,"quote"),/updated checkout total/);payload.feeRule=previous;
 const {skipWallet: walletChoice, ...withWallet} = input;
 assert.equal(walletChoice,true);
 await assert.rejects(priceCheckout(tx,"customer",withWallet,"quote"),/quote changed/);
 checkWalletQuote(payload,0,"quote");
 assert.throws(()=>checkWalletQuote({...payload,walletApplied:340.5},316,"quote"),/Wallet balance changed/);
 checkWalletQuote({...payload,walletApplied:340.5},400,"quote");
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
