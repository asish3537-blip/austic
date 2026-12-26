import {test} from "node:test";
import assert from "node:assert/strict";
import {withFirstDelivery,menuShare,menuTotal,billedMeal,bookedFees,mealUnit} from "../lib/meal-billing";
import {groupSharePaise} from "../lib/delivery-fares";
import {priceCheckout} from "../lib/checkout-pricing";
import {kitchenMoney} from "../lib/customer-kitchen-types";
import {planDue,planWindow} from "../lib/plan-alerts";
import {planEmail,kitchenDigest} from "../lib/plan-summary";
import {expireWeeklyMeal} from "../lib/weekly-meal-deadlines";
import type {Prisma} from "../app/generated/prisma/client";

test("₹50 menu, two servings, delivery bands and seven checkouts reconcile",async()=>{
 const meal={price:75,kitchenNet:50},price=mealUnit(meal);
 const tx={order:{count:async()=>1}} as unknown as Prisma.TransactionClient;
 assert.equal(price,53);
 const eligible={price,freeFirst:true,deliveryShare:14.5};
 assert.equal(menuTotal(withFirstDelivery(eligible,1)),53);
 assert.equal(menuTotal(withFirstDelivery(eligible,1,false)),67.5);
 assert.equal(menuTotal(withFirstDelivery(eligible,4),4),226.5);
 assert.equal(kitchenMoney(menuTotal({price,deliveryShare:menuShare(5000)})),"₹67.50");
 assert.equal(menuTotal({price,deliveryShare:menuShare(5000)},2),120.5);
 for(const meters of [100,5000,5001,10000,10001,15001,20000])for(const days of [1,7])for(const qty of [1,2]){
  const deliveryShare=menuShare(meters);
  const q=await priceCheckout(tx,"fake",{target:"menus:fixture",food:Array(days).fill(price*qty),distanceKm:meters/1000,included:Array(days).fill(true)});
  assert.equal(q.total,days*menuTotal({price,deliveryShare},qty));
  assert.equal(q.platformFee,0);
  const snapshot=billedMeal(meal,qty,meters/1000,deliveryShare);
  const fees=bookedFees(snapshot)!;
  assert.equal(fees.customer,300*qty);
  assert.equal(fees.kitchen,200+250*qty);
  assert.equal(snapshot.kitchenNetPaise+fees.total+deliveryShare*200,q.totals[0]*100);
  const saved=groupSharePaise(snapshot,{additionalStop:true,method:"ROUTE_MIN19_EXTRA10",soloPaise:deliveryShare*200},10);
  assert.equal(snapshot.kitchenNetPaise+saved+fees.total+1000+saved,q.totals[0]*100);
 }
 assert.equal(bookedFees({platformFeePaise:300}),null);
 assert.equal(bookedFees(billedMeal({price:50},1,5,14.5))!.commission,750);
});
test("same-day IST release and missed tick catch-up, seven dates",()=>{
 for(let i=0;i<7;i++){
  const at=new Date(Date.parse("2026-12-28T12:30:00+05:30")+86400000*i);
  assert.equal(planDue(at,new Date(+at-14400001)),false);
  assert.equal(planDue(at,new Date(+at-14400000)),true);
  assert.equal(planDue(at,new Date(+at-8300000)),true);
 }
 const early=new Date("2026-12-28T02:00:00+05:30");
 assert(!planDue(early,new Date("2026-12-27T23:59:59+05:30")));
 assert(planDue(early,planWindow(early).gte));
});
test("one plan email lists every day, ten kitchen orders form a single summary",()=>{
 const days=Array.from({length:10},(_,i)=>({scheduledFor:new Date(Date.UTC(2026,11,28+i,7)),status:"ORDER_PLACED",paymentStatus:"CAPTURED",weeklyPaymentDueAt:null,items:[{mealName:"Lunch "+i,quantity:1}],totalAmount:67.5}));
 for(const lang of ["en","hi","or"] as const){
  const email=planEmail("fixture","Test Kitchen",days.slice(0,7),lang);
  for(let i=0;i<7;i++)assert(email.text.includes("Lunch "+i));
  assert(!email.text.includes("Lunch 7"));assert(email.text.includes("472.50"));
 }
 assert.match(kitchenDigest(Array(10).fill(days[0])).body,/10 orders · 10 servings/);
});
test("overdue unpaid day cancels once and leaves the six paid dates active",async()=>{
 const now=new Date();
 let active=true,notices=0,cancelled=0;
 const tx={order:{findFirst:async()=>active?{customerId:"c",subscriptionId:"s",scheduledFor:now,items:[]}:null,updateMany:async()=>{active=false;return {count:1}},count:async()=>6},
  walletLedgerEntry:{aggregate:async()=>({_sum:{amount:null}})},payment:{updateMany:async()=>({})},delivery:{updateMany:async()=>({})},
  orderEvent:{create:async()=>({})},cancellationRequest:{create:async()=>{cancelled++}},notification:{createMany:async()=>{notices++}},subscription:{updateMany:async()=>({count:0}),update:async()=>assert.fail("whole plan closed")}} as unknown as Prisma.TransactionClient;
 assert(await expireWeeklyMeal(tx,"d",now));assert(!await expireWeeklyMeal(tx,"d",now));
 assert.deepEqual([notices,cancelled],[1,1]);
});
