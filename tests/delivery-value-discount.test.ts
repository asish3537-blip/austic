import test from 'node:test';
import assert from 'node:assert/strict';
import {deliveryValueDiscount} from '../lib/delivery-value-discount';
const quote=(foodBasisPaise:number,customerDeliveryPaise=1900,mealPlan=false,groupingSurchargePaise=0)=>deliveryValueDiscount({foodBasisPaise,customerDeliveryPaise,mealPlan,groupingSurchargePaise});
test('strict order-value thresholds, highest tier only',()=>{
 for(const [food,percent,fee] of [[29999,0,1900],[30000,0,1900],[30001,20,1520],[50000,20,1520],[50001,50,950]]){
  const q=quote(food); assert.equal(q.discountPercent,percent);assert.equal(q.payableDeliveryPaise,fee);
 }
});
test('₹19 cap only on meal plan dates; discount applies to capped customer fee',()=>{
 assert.equal(quote(10000,2900,true).payableDeliveryPaise,1900);
 assert.equal(quote(10000,2900,false).payableDeliveryPaise,2900);
 assert.equal(quote(30100,2900,true).payableDeliveryPaise,1520);
 assert.equal(quote(50100,2900,true).payableDeliveryPaise,950);
 assert.equal(quote(50100,2900,true).capSavingPaise,1000);
 assert.equal(quote(10000,1450,true).payableDeliveryPaise,1450);
});
test('grouping surcharge stays separate; free delivery cannot yield negative totals',()=>{
 assert.equal(quote(50100,1900,false,1000).payableDeliveryPaise,1950);
 assert.equal(quote(50100,0,false,1000).payableDeliveryPaise,1000);
 assert.equal(quote(50100,0,true).payableDeliveryPaise,0);
});
test('paise rounding conserves charge and bounds discounts; invalid inputs rejected',()=>{
 for(let amount=0;amount<=10000;amount++)for(const food of [30001,50001]){
  const q=quote(food,amount,true);assert.equal(q.capSavingPaise+q.discountPaise+q.netDeliveryPaise,amount);assert.ok(q.netDeliveryPaise>=0&&q.netDeliveryPaise<=1900);
 }
 for(const amount of [-1,1.25,NaN,Infinity])assert.throws(()=>quote(50100,amount),/Invalid/);
});

import {deliverySavingsFunding} from '../lib/delivery-value-discount';
import {promotionalKitchenSnapshot,kitchenDeliverySnapshot} from '../lib/kitchen-delivery-policy';
import {splitFood} from '../lib/settlement';
import {cancellationRefundSplit} from '../lib/cancellation-refund-split';
import type {Prisma} from '../app/generated/prisma/client';
import {priceCheckout,inputHash} from '../lib/checkout-pricing';
test('both sponsors fund half the additional cap and discount, without reducing rider fare',()=>{
 const s=quote(50100,1450,true);
 assert.equal(s.netDeliveryPaise,725);assert.deepEqual(deliverySavingsFunding(s),{kitchenPaise:362,paustikPaise:363});
 const base=splitFood(150);
 const before=kitchenDeliverySnapshot(base,12,14.5,null);
 const after=promotionalKitchenSnapshot(base,12,7.25,null,false,s);
 assert.equal(after.kitchenNetPaise,before.kitchenNetPaise!-362);
 assert.equal(after.kitchenCommissionPaise,before.kitchenCommissionPaise!+362);
 assert.ok("kitchenDeliveryPaise" in after);assert.equal(after.kitchenDeliveryPaise,1450);
 assert.equal(after.customerDeliveryPaise,725);
 assert.equal(after.deliveryPromoKitchenPaise,362);
 assert.equal(after.deliveryPromoPaustikPaise,363);
 assert.deepEqual(deliverySavingsFunding(quote(50001,1)),{kitchenPaise:0,paustikPaise:1});
 assert.throws(()=>promotionalKitchenSnapshot({kitchenNetPaise:1700},12,7.25,null,false,s),/Insufficient/);
});
test('7-day total food basis, normal fee sharing, no discount added twice, old quotes rejected',async()=>{
 const tx={order:{count:async()=>1}} as unknown as Prisma.TransactionClient;
 const input={target:"menus:weekly",food:[80,80,80,80,80,80,80],distanceKm:12,couponCode:""};
 const q=await priceCheckout(tx,"c",input);
 assert.deepEqual(q.delivery,Array(7).fill(9.5));assert.equal(q.deliveryFee,66.5);
 assert.equal(q.deliveryValueSavingsPaise,13650);
 assert.equal(q.discount,0);assert.equal(q.total,635.5);
 assert.equal(Math.round(q.totals.reduce((a,b)=>a+b,0)*100),Math.round(q.total*100));
 assert.equal(q.deliveryValueSavings[0].foodBasisPaise,56000);
 const saved={customerId:"c",expiresAt:new Date(Date.now()+60000),inputHash:inputHash(input),payload:{...q,feeRule:{...q.feeRule,deliveryValuePricingVersion:undefined}}};
 const confirm={checkoutQuote:{findUnique:async()=>saved}} as unknown as Prisma.TransactionClient;
 await assert.rejects(priceCheckout(confirm,"c",input,"old"),/Review/);
 const oldDailyFeeQuote={...saved,payload:{...q,platformFees:Array(7).fill(6),platformFee:42,total:668.5}};
 await assert.rejects(priceCheckout({checkoutQuote:{findUnique:async()=>oldDailyFeeQuote}} as unknown as Prisma.TransactionClient,"c",input,"old-daily-fees"),/Review/);
 const single=await priceCheckout(tx,"c",{...input,target:"menus:single",food:[501]});
 assert.equal(single.deliveryFee,28);
 const group=await priceCheckout(tx,"c",{...input,target:"menus:group",food:[501],groupedDelivery:true});
 assert.equal(group.deliveryFee,9.5);
 const product=await priceCheckout(tx,"c",{...input,target:"products:group",food:[501],groupedDelivery:true,kitchenDeliveryFeePaise:2900});
 assert.equal(product.deliveryFee,24.5);
});
test('source refunds use only discounted money actually paid, not the promotional credit',()=>{
 const s=quote(50100,2450,true);
 const dailyPaid=15000+900+s.netDeliveryPaise;
 const r=cancellationRefundSplit(10000,dailyPaid-10000,500,"source");
 assert.equal(r.walletPaise,10000);assert.equal(r.gatewayPaise,dailyPaid-10500);assert.equal(r.totalPaise,dailyPaid-500);
});

import {mealCustomerFarePaise,distanceFare} from "../lib/delivery-fares";
test("customer distance bands, hard daily group cap, and unchanged ASAP gross fare",async()=>{
 const tx={order:{count:async()=>1}} as unknown as Prisma.TransactionClient;
 for(const [meters,expected] of [[0,900],[1000,900],[2000,900],[2000.01,1900],[5000,1900],[5000.01,2900],[7000,2900],[7000.01,3800],[9000,3800],[9000.01,4700],[11000,4700],[12000,5600],[25000,11000]]){
  assert.equal(mealCustomerFarePaise(meters),expected);
  assert.equal(distanceFare(meters),29);
  const input={target:"menus:single",food:[100],distanceKm:meters/1000};
  const q=await priceCheckout(tx,"c",input);assert.equal(q.deliveryFee,expected/100);
  const group=await priceCheckout(tx,"c",{...input,groupedDelivery:true});assert.equal(group.deliveryFee,19);
  assert.equal(group.feeRule.groupedDeliveryPaise,expected===900?1000:0);
  if(meters>7000)assert.equal(group.deliveryValueSavings[0].capSavingPaise,1000,"do not fund a long-distance surcharge that never applies to a grouped meal");
  const week=await priceCheckout(tx,"c",{...input,food:[100,100,100]});assert.equal(week.deliveryFee,3*Math.min(19,expected/100));
 }
 assert.throws(()=>mealCustomerFarePaise(NaN));
 const flat=await priceCheckout(tx,"c",{target:"menus:single",food:[100],distanceKm:2,kitchenDeliveryFeePaise:20000});
 assert.equal(flat.deliveryFee,9);
 const grouped=quote(30100,2900,true,1000);assert.equal(grouped.payableDeliveryPaise,1520);assert.equal(grouped.groupingSurchargePaise,0);
 const short=quote(50100,900,true,1000);assert.equal(short.payableDeliveryPaise,1450);assert.equal(short.groupingSurchargePaise,1000);
});

test("screenshot fare at 20 km is preserved, and a corrected nearby pin changes the quote",async()=>{
 const tx={order:{count:async()=>1}} as unknown as Prisma.TransactionClient;
 for(const food of [55,99]){
  const old=await priceCheckout(tx,"c",{target:"menus:single",food:[food],distanceKm:20});
  const fixed=await priceCheckout(tx,"c",{target:"menus:single",food:[food],distanceKm:1});
  assert.equal(old.deliveryFee,92);assert.equal(fixed.deliveryFee,9);
  assert.equal(old.total,food===55?151.75:197.95);
  assert.equal(fixed.total,food===55?68.75:114.95);
 }
 const plan=await priceCheckout(tx,"c",{target:"menus:weekly",food:[100,100,100],distanceKm:20});
 assert.equal(plan.platformFee,9);assert.deepEqual(plan.platformFees,[3,3,3]);
 const group=await priceCheckout(tx,"c",{target:"menus:group",food:[501],distanceKm:20,groupedDelivery:true});
 assert.equal(group.deliveryFee,9.5);
});
