import { registerHooks } from "node:module";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import test from "node:test";

test("combined cart resolves real catalogue and ownership, groups meal/product slots, preserves stock and rejects stale requests",async()=>{
 assert.equal(process.env.DATABASE_URL,"postgresql://test@127.0.0.1:5557/paustik_test");
 assert.equal(process.env.PAUSTIK_LOCAL_POSTGRES,"true");
 assert.ok(!process.env.VERCEL&&process.env.NODE_ENV!=="production");
 const hooks=registerHooks({resolve(name,ctx,next){if(name==="server-only")return {url:"data:text/javascript,export default {}",shortCircuit:true};return next(name,ctx);}});
 const {prisma:db}=await import("../lib/prisma.ts");
 const {resolveCombinedCartSelections}=await import("../lib/combined-cart-catalog.ts");
 const {combinedCartPricing}=await import("../lib/combined-cart-pricing.ts");
 const {productTerms,productInclude}=await import("../lib/food-marketplace.ts");
 const {mealDeliveryInstant}=await import("../lib/marketplace-rules.ts");
 const oldFetch=globalThis.fetch;
 globalThis.fetch=async()=>{throw new Error("Network forbidden in isolated test");};
 const city="Cart fixture "+randomUUID(),now=new Date();
 const date=new Date(now);date.setUTCHours(0,0,0,0);date.setUTCDate(date.getUTCDate()+2);
 const scheduledFor=mealDeliveryInstant(date,"12:30");
 const createUser=role=>db.user.create({data:{name:"Fixture",email:randomUUID()+"@example.invalid",passwordHash:"disabled",role,status:"ACTIVE",emailVerifiedAt:now}});
 try{
  const [customer,mother,rider,stranger]=await Promise.all([createUser("CUSTOMER"),createUser("MOTHER"),createUser("DELIVERY_AGENT"),createUser("CUSTOMER")]);
  const profile=await db.motherProfile.create({data:{userId:mother.id,cuisine:"Fixture",verificationStatus:"APPROVED"}});
  const addr={label:"Home",recipientName:"Fixture",phone:"9876543210",addressLine1:"Fixture Street",locality:"Fixture",city,pinCode:"751018",latitude:20.25,longitude:85.85};
  const [a,b,foreign]=await Promise.all([db.address.create({data:{...addr,userId:customer.id,isDefault:true}}),db.address.create({data:{...addr,userId:customer.id,label:"Other"}}),db.address.create({data:{...addr,userId:stranger.id}})]);
  const kitchen=await db.kitchen.create({data:{motherId:profile.id,name:"Fixture kitchen",cuisine:"Fixture",addressLine1:addr.addressLine1,locality:addr.locality,city,pinCode:addr.pinCode,verificationStatus:"APPROVED",isAcceptingOrders:true,latitude:20.25,longitude:85.85,deliveryFeePaise:3000}});
  await db.deliveryAgentProfile.create({data:{userId:rider.id,vehicleType:"Fixture",verificationStatus:"APPROVED",isAvailable:true,serviceCity:city,serviceLatitude:20.25,serviceLongitude:85.85,serviceRadiusMeters:25000}});
  const meal=await db.meal.create({data:{kitchenId:kitchen.id,name:"Fixture meal",price:100,category:"VEGETARIAN",cuisine:"Fixture",oneTimeOnly:true}});
  const cycle=await db.menuCycle.create({data:{kitchenId:kitchen.id,startsOn:date,endsOn:date,name:"Fixture menu",status:"PUBLISHED"}});
  const menu=await db.menu.create({data:{kitchenId:kitchen.id,mealId:meal.id,cycleId:cycle.id,serviceDate:date,deliveryTime:"12:30",mealPeriod:"LUNCH",stockCount:4,isAvailable:true}});
  const productMeal=await db.meal.create({data:{kitchenId:kitchen.id,name:"Fixture product",price:80,category:"VEGETARIAN",cuisine:"Fixture",oneTimeOnly:true}});
  const product=await db.foodProduct.create({data:{mealId:productMeal.id,unitLabel:"250 g",stockCount:4,minimumQuantity:1,preparationMode:"MADE_TO_ORDER",preparationMinutes:30,storageInstructions:"Fixture",shelfLifeHours:48,isActive:true},include:productInclude});
  const r=await db.productRequest.create({data:{customerId:customer.id,productId:product.id,addressId:a.id,quantity:1,status:"CUSTOMER_CONFIRM",scheduledFor,expiresAt:new Date(now.getTime()+20*60000),unitPrice:80,deliveryFee:30,snapshot:{terms:productTerms(product),directCheckout:true}}});
  const mealSelection={kind:"meal",menuId:menu.id,addressId:a.id,quantity:1};
  const productSelection={kind:"product",requestId:r.id,version:r.version};
  const resolve=lines=>db.$transaction(tx=>resolveCombinedCartSelections(tx,customer.id,lines,now));
  const initial=await resolve([mealSelection,productSelection]);
  assert.equal(initial.groups.length,1);assert.equal(initial.rows.length,2);assert.equal(initial.groups[0].scheduledFor,scheduledFor.toISOString());
  const pricing=combinedCartPricing(initial.rows.map(row=>row.line),{firstOrderEligible:false});
  assert.equal(pricing.groups.length,1);assert.equal(pricing.subtotalPaise,18000);assert.equal(pricing.deliveryPaise,3000);
  assert.equal(pricing.menuPaise+pricing.itemizedDeliveryPaise,21000);
  assert.equal((await resolve([productSelection,mealSelection])).fingerprint,initial.fingerprint);
  assert.equal((await resolve([{...mealSelection,addressId:b.id},productSelection])).groups.length,2);
  await assert.rejects(resolve([{...mealSelection,addressId:foreign.id}]),/own saved delivery address/);
  await assert.rejects(resolve([{...mealSelection,unitFoodPaise:1}]),/Choose available meals/);
  await assert.rejects(resolve([{...productSelection,version:r.version+1}]),/changed or expired/);
  await assert.rejects(resolve([productSelection,productSelection]),/Duplicate product request/);
  await assert.rejects(resolve([{...mealSelection,quantity:3},{...mealSelection,addressId:b.id,quantity:2}]),/Not enough remaining units/);
  // A weekly plan resolves its actual regular service days; the matching
  // first day shares one delivery with the one-time meal and product.
  const regular=await db.meal.create({data:{kitchenId:kitchen.id,name:"Fixture regular",price:100,category:"VEGETARIAN",cuisine:"Fixture",tier:"BASE",components:["Rice","Dal"],oneTimeOnly:false}});
  const days=[];const planEnd=new Date(date);planEnd.setUTCDate(planEnd.getUTCDate()+2);
  const planCycle=await db.menuCycle.create({data:{kitchenId:kitchen.id,startsOn:date,endsOn:planEnd,name:"Fixture weekly plan",status:"PUBLISHED"}});
  for(let offset=0;offset<3;offset++){
   const d=new Date(date);d.setUTCDate(d.getUTCDate()+offset);
   const m=await db.menu.create({data:{kitchenId:kitchen.id,mealId:regular.id,cycleId:planCycle.id,serviceDate:d,deliveryTime:"12:30",mealPeriod:"LUNCH",stockCount:4,isAvailable:true}});
   days.push(m.id);
  }
  const plan={kind:"plan",menuIds:days,addressId:a.id,quantity:1};
  const mixed=await resolve([plan,mealSelection,productSelection]);
  assert.equal(mixed.rows.length,5);assert.equal(mixed.groups.length,3);
  assert.equal(mixed.groups[0].lines.length,3);
  await assert.rejects(resolve([{...plan,menuIds:[days[0],days[0],days[1]]}]),/one meal on each plan day/);
  assert.equal((await db.menu.findUnique({where:{id:menu.id}})).stockCount,4);
  assert.equal((await db.foodProduct.findUnique({where:{id:product.id}})).stockCount,4);
  assert.equal(await db.order.count({where:{customerId:customer.id}}),0);
  await db.productRequest.update({where:{id:r.id},data:{snapshot:{terms:"changed",directCheckout:true}}});
  await assert.rejects(resolve([mealSelection,productSelection]),/price or terms changed/);
  await db.kitchen.update({where:{id:kitchen.id},data:{isAcceptingOrders:false}});
  await assert.rejects(resolve([mealSelection]),/not accepting orders/);
 }finally{globalThis.fetch=oldFetch;hooks.deregister();await db.$disconnect();}
});
