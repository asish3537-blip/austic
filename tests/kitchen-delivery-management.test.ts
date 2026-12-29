import test from "node:test";
import assert from "node:assert/strict";
import {inputHash,priceCheckout,type PricingInput} from "../lib/checkout-pricing";
import {kitchenFeeInput,kitchenDeliverySnapshot,validKitchenFee,configuredKitchenFee,fleetOfferAllows,fleetPickupAllowed,kitchenOfferAllows,preferredOfferOpen} from "../lib/kitchen-delivery-policy";
import {sharedMealSnapshot,groupSharePaise} from "../lib/delivery-fares";
import {splitFood,retainedValue} from "../lib/settlement";
import type {Prisma} from "../app/generated/prisma/client";

const tx={order:{count:async()=>1}} as unknown as Prisma.TransactionClient;
const base:PricingInput={target:"menus:meal:1:address",food:[100],distanceKm:5,couponCode:""};

test("default customer distance pricing updated, kitchen snapshot unchanged; zero is an explicit fee, not null",async()=>{
 assert.deepEqual(kitchenFeeInput(null),{});
 assert.deepEqual(kitchenFeeInput(0),{kitchenDeliveryFeePaise:0});
 assert.equal((await priceCheckout(tx,"customer",base)).deliveryFee,19);
 assert.deepEqual(kitchenDeliverySnapshot(splitFood(100),5,14.5,null),sharedMealSnapshot(splitFood(100),5,14.5));
 const free=await priceCheckout(tx,"customer",{...base,...kitchenFeeInput(0)});
 assert.deepEqual(free.delivery,[0]);assert.equal(free.total,107);assert.equal(free.feeRule.method,"KITCHEN_FLAT_V1");
});
test("a flat fee is charged only once per order date, including weekly plans and homemade products",async()=>{
 const q=await priceCheckout(tx,"customer",{...base,food:[100,100,100],...kitchenFeeInput(1234)});
 assert.deepEqual(q.delivery,[12.34,12.34,12.34]);assert.equal(q.deliveryFee,37.02);
 assert.equal(Math.round(q.total*100),Math.round(q.totals.reduce((a,b)=>a+b,0)*100));
 const product=await priceCheckout(tx,"customer",{...base,target:"product:product:version",...kitchenFeeInput(0)});
 assert.equal(product.deliveryFee,0);assert.equal(product.total,107);
});
test("kitchen subsidises the reserve, never adds an unexpected fee; excess goes to the kitchen",()=>{
 const food=splitFood(100);
 for(const configured of [0,1234,2900,4000,20000]){
  const fee=configured/100, snapshot=kitchenDeliverySnapshot(food,5,fee,configured);
  const total=100+food.platformFeePaise/100+fee;
  assert.equal(retainedValue(total,0,snapshot.kitchenNetPaise!/100,19),retainedValue(121.5,0,sharedMealSnapshot(food,5,14.5).kitchenNetPaise/100,19));
  assert.equal(snapshot.kitchenNetPaise!+snapshot.kitchenCommissionPaise!,10000+Math.max(0,configured-2900));
  assert.equal(groupSharePaise(snapshot,{method:"ROUTE_MIN19_EXTRA10",additionalStop:true,soloPaise:1900},10),0);
 }
 assert.throws(()=>kitchenDeliverySnapshot({kitchenNetPaise:1000},5,0,0),/Insufficient/);
 assert.equal(kitchenDeliverySnapshot(food,5,0,1234).kitchenNetPaise,kitchenDeliverySnapshot(food,5,12.34,1234).kitchenNetPaise);
});
test("old quote rejected after fee changes, zero remains bound to customer and current pricing",async()=>{
 const input={...base,...kitchenFeeInput(0)},payload=await priceCheckout(tx,"customer",input);
 const quote={customerId:"customer",expiresAt:new Date(Date.now()+60000),inputHash:inputHash(input),payload};
 const quoted={checkoutQuote:{findUnique:async()=>quote}} as unknown as Prisma.TransactionClient;
 assert.equal(await priceCheckout(quoted,"customer",input,"quote"),payload);
 await assert.rejects(priceCheckout(quoted,"customer",{...base,...kitchenFeeInput(1200)},"quote"),/quote changed/);
 await assert.rejects(priceCheckout(quoted,"customer",base,"quote"),/quote changed/);
 await assert.rejects(priceCheckout(quoted,"other",input,"quote"),/quote changed/);
 for(const fee of [-1,0.1,20001,NaN,Infinity,"0"])assert.equal(validKitchenFee(fee),false);
});
test("active kitchen offers grant only the nominated rider eligibility, never assignment; expiry reopens the pool",()=>{
 const now=new Date("2026-12-28T09:00:00Z"),expires=new Date(now.getTime()+300000);
 const offer={status:"ASSIGNED",agentId:null,acceptedAt:null,kitchenOfferAgentId:"preferred",kitchenOfferExpiresAt:expires};
 assert.equal(preferredOfferOpen(offer,now),true);
 assert.equal(kitchenOfferAllows(offer,"preferred",now),true);
 assert.equal(kitchenOfferAllows(offer,"other",now),false);
 assert.equal(preferredOfferOpen(offer,expires),false);
 assert.equal(kitchenOfferAllows(offer,"other",expires),true);
 assert.equal(kitchenOfferAllows({...offer,kitchenOfferAgentId:null,kitchenOfferExpiresAt:null},"other",now),true);
 assert.equal(preferredOfferOpen({...offer,agentId:"preferred",acceptedAt:now},now),false);
});

test("paid custom fees start at ₹9; free stays distinct from standard and distance fee caps at ₹200",()=>{
 for(const n of [1,899,8.99])assert.equal(validKitchenFee(n),false);
 assert.equal(validKitchenFee(900),true);
 assert.equal(configuredKitchenFee({deliveryFeePaise:0},10),0);
 assert.equal(configuredKitchenFee({deliveryFeePaise:null},10),null);
 assert.equal(configuredKitchenFee({deliveryFeePaise:900,deliveryPerKmPaise:300},2.5),1650);
 assert.equal(configuredKitchenFee({deliveryFeePaise:900,deliveryPerKmPaise:20000},5),20000);
 assert.throws(()=>configuredKitchenFee({deliveryFeePaise:0,deliveryPerKmPaise:300},1));
});
test("private kitchen fleet requires kitchen ownership and active explicit offer; expiry cannot publish the job",()=>{
 const now=new Date(), expires=new Date(now.getTime()+300000);
 const own={id:"own",fleetKitchenId:"k1"}, other={id:"other",fleetKitchenId:"k2"}, general={id:"general",fleetKitchenId:null};
 const order={ownFleet:true,kitchenId:"k1",delivery:{kitchenOfferAgentId:"own",kitchenOfferExpiresAt:expires}};
 assert.equal(fleetOfferAllows(order,own,now),true);
 assert.equal(fleetOfferAllows(order,other,now),false);
 assert.equal(fleetOfferAllows(order,general,now),false);
 assert.equal(fleetOfferAllows(order,own,expires),false);
 assert.equal(fleetOfferAllows({...order,delivery:null},own,now),false);
 assert.equal(fleetOfferAllows({...order,ownFleet:false},general,now),true);
 assert.equal(fleetOfferAllows({...order,ownFleet:false},own,now),false);
 assert.equal(fleetPickupAllowed({id:"k1",ownFleet:true},own),true);
 assert.equal(fleetPickupAllowed({id:"k1",ownFleet:true},general),false);
});
