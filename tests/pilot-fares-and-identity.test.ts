import assert from "node:assert/strict";
import test from "node:test";
import {distanceFare,groupSharePaise,sharedMealSnapshot} from "../lib/delivery-fares";
import {foodOnlyPrice,menuPrice} from "../lib/menu-price";
import {splitFood,retainedValue} from "../lib/settlement";
import {priceCheckout} from "../lib/checkout-pricing";
import {queueCustomerWelcome} from "../lib/customer-email-journey";
import {applicationEmailKind,welcomeEmailKind} from "../lib/customer-email-kinds";
import {weeklyPayoutCutoff} from "../lib/weekly-payout-policy";
import type {Prisma} from "../app/generated/prisma/client";

test("new gross fare is capped at ₹29 at all eligible distances",()=>{
 assert.deepEqual([0,5000,5001,10000,10001,15000,15001,20000,25000].map(distanceFare),[29,29,29,29,29,29,29,29,29]);
 assert.throws(()=>distanceFare(NaN));
 assert.throws(()=>distanceFare(-1));
});
test("menu price excludes the old allowance once",()=>{
 assert.equal(foodOnlyPrice({price:menuPrice(69),kitchenNet:69}),menuPrice(69,8,0));
 assert.equal(foodOnlyPrice({price:95,kitchenNet:null}),95);
});
test("weekly quote is the sum of individual days with a platform fee per order",async()=>{
 const tx={order:{count:async()=>1}} as unknown as Prisma.TransactionClient;
 for(const km of [5,5.001,10,20]){
  const q=await priceCheckout(tx,"fixture",{target:"menus:test",distanceKm:km,food:[100,50,80],included:[true,false,true]});
  assert.deepEqual(q.platformFees,[7,4.5,6]);assert.equal(q.platformFee,17.5);
  assert.deepEqual(q.delivery,Array(3).fill(Math.min(19,distanceFare(km*1000)/2)));
  assert.equal(q.total,q.totals.reduce((a,b)=>a+b,0));
 }
});
test("COD uses the same fee and an old zero-fee quote requires review",async()=>{
 const input={target:"menus:x",cod:true,distanceKm:1,food:[100],included:[true]};
 const tx={order:{count:async()=>1}} as unknown as Prisma.TransactionClient;
 const q=await priceCheckout(tx,"fixture",input);
 assert.equal(q.total,121.5);
 const {inputHash}=await import("../lib/checkout-pricing");
 const saved={customerId:"fixture",expiresAt:new Date(Date.now()+90000),inputHash:inputHash({...input,couponCode:""}),payload:{...q,platformFees:[0]}};
 await assert.rejects(priceCheckout({checkoutQuote:{findUnique:async()=>saved}} as unknown as Prisma.TransactionClient,"fixture",input,"old"),/Review/);
});
test("group savings are capped and do not increase retained earnings",()=>{
 const base=splitFood(100);
 const s=sharedMealSnapshot(base,5,14.5);
 const rule={method:"ROUTE_MIN19_EXTRA10",additionalStop:true,soloPaise:1900};
 const share=groupSharePaise(s,rule,10);
 assert.equal(s.kitchenNetPaise,7550);
 assert.equal(share,450);
 assert.equal(groupSharePaise(s,rule,19),0);
 assert.equal(groupSharePaise(s,{...rule,additionalStop:false},10),0);
 assert.equal(groupSharePaise({...s,customerDeliveryPaise:150},rule,10),150);
 assert.equal(groupSharePaise({},rule,10),0);
 assert.equal(retainedValue(121.50,0,75.5,19),retainedValue(121.50-share/100,0,75.5+share/100,10));
});
test("weekly cutoff switches at Monday midnight IST",()=>{
 assert.equal(weeklyPayoutCutoff(new Date("2026-12-27T18:30:00Z")).toISOString(),"2026-12-27T18:30:00.000Z");
});
for(const customer of [true,false])test(customer?"verification claims a welcome once":"partner gets only an application acknowledgement",async()=>{
 let verified=false;
 const notices:string[]=[];
 const tx={user:{updateMany:async({where}:{where:{role:unknown}})=>{
   if(verified||(where.role==="CUSTOMER")!==customer)return {count:0};
   verified=true;return {count:1};
 }},notification:{create:async({data}:{data:{kind:string}})=>notices.push(data.kind)}} as unknown as Prisma.TransactionClient;
 await Promise.all([queueCustomerWelcome(tx,"fixture"),queueCustomerWelcome(tx,"fixture")]);
 assert.deepEqual(notices,[customer?welcomeEmailKind:applicationEmailKind]);
});
