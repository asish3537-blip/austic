import {registerHooks} from "node:module";
import {randomUUID} from "node:crypto";
import assert from "node:assert/strict";
import test from "node:test";

test("weekly menu and private rider favourites respect ownership, stock and dispatch",async()=>{
 assert.equal(process.env.DATABASE_URL,"postgresql://test@127.0.0.1:5557/paustik_test");
 assert.equal(process.env.PAUSTIK_LOCAL_POSTGRES,"true");
 assert.ok(!process.env.VERCEL&&process.env.NODE_ENV!=="production");
 const hooks=registerHooks({resolve(name,ctx,next){
  if(name==="server-only")return {url:"data:text/javascript,export default {}",shortCircuit:true};
  if(name==="@/lib/auth"||name.endsWith("/lib/auth.ts"))return {url:"data:text/javascript,export async function getCurrentUser(){return globalThis.__repeatFixtureUser}",shortCircuit:true};
  return next(name,ctx);
 }});
 const {prisma:db}=await import("../lib/prisma.ts");
 const {GET:weeks,POST:repeat}=await import("../app/api/mother/menu/repeat-week/route.ts");
 const {GET:readFavourites,POST:favorite}=await import("../app/api/delivery/favourites/route.ts");
 const {GET:partnerFeedback}=await import("../app/api/partner/feedback/route.ts");
 const {loadActiveWork}=await import("../lib/active-work.ts");
 const post=(handler,payload,origin="https://example.invalid")=>handler(new Request("https://example.invalid/api",{method:"POST",headers:{Origin:origin},body:JSON.stringify(payload)}));
 const auth=(user)=>globalThis.__repeatFixtureUser=user;
 const createUser=(role)=>db.user.create({data:{name:"Private fixture "+role,email:randomUUID()+"@example.invalid",role,status:"ACTIVE",passwordHash:"disabled"}});
 const date=(d)=>d.toISOString().slice(0,10);
 const plus=(d,n)=>new Date(d.getTime()+n*86400000);
 try{
  const [mother,other,rider,otherRider,customer]=await Promise.all([createUser("MOTHER"),createUser("MOTHER"),createUser("DELIVERY_AGENT"),createUser("DELIVERY_AGENT"),createUser("CUSTOMER")]);
  const [agent,agent2,profile]=await Promise.all([
   db.deliveryAgentProfile.create({data:{userId:rider.id,vehicleType:"Fixture",verificationStatus:"APPROVED"}}),
   db.deliveryAgentProfile.create({data:{userId:otherRider.id,vehicleType:"Fixture",verificationStatus:"APPROVED"}}),
   db.motherProfile.create({data:{userId:mother.id,cuisine:"Fixture",verificationStatus:"APPROVED"}})]);
  const addressInfo={addressLine1:"Private address",locality:"Fixture",city:"Fixture",pinCode:"000000"};
  const kitchen=await db.kitchen.create({data:{...addressInfo,motherId:profile.id,cuisine:"Fixture",name:"Test kitchen",verificationStatus:"APPROVED",isAcceptingOrders:true,latitude:20,longitude:85}});
  const address=await db.address.create({data:{...addressInfo,userId:customer.id,recipientName:"Private recipient",phone:"0000000000"}});
  const meal=await db.meal.create({data:{kitchenId:kitchen.id,name:"Fixture meal",price:159,category:"VEGETARIAN",cuisine:"Fixture",oneTimeOnly:true}});
  const today=new Date();today.setUTCHours(0,0,0,0);
  const start=plus(today,-((today.getUTCDay()+6)%7)-7),target=plus(start,14);
  const cycle=await db.menuCycle.create({data:{kitchenId:kitchen.id,startsOn:start,endsOn:plus(start,6),name:"Fixture source",status:"PUBLISHED"}});
  await db.menu.createMany({data:[{serviceDate:start,deliveryTime:"08:00",mealPeriod:"BREAKFAST"},{serviceDate:plus(start,6),deliveryTime:"19:00",mealPeriod:"DINNER"}].map(row=>({...row,cycleId:cycle.id,kitchenId:kitchen.id,mealId:meal.id,stockCount:0,isAvailable:true}))});
  const payload={cycleId:cycle.id,target:date(target),servings:12};
  auth(other);assert.equal((await post(repeat,payload)).status,409);
  auth(mother);assert((await (await weeks()).json()).weeks.some(w=>w.id===cycle.id));
  assert.equal((await post(repeat,payload,"https://other.invalid")).status,403);
  assert.equal((await post(repeat,{...payload,target:date(plus(target,1))})).status,409);
  const results=await Promise.all([post(repeat,payload),post(repeat,payload)]);assert.deepEqual(results.map(r=>r.status).sort(),[201,409]);
  const copied=await db.menu.findMany({where:{kitchenId:kitchen.id,serviceDate:{gte:target}},orderBy:{serviceDate:"asc"}});
  assert.deepEqual(copied.map(r=>[date(r.serviceDate),r.stockCount,r.deliveryTime,r.isAvailable]),[[date(target),12,"08:00",false],[date(plus(target,6)),12,"19:00",false]]);
  assert.equal(await db.menu.count({where:{cycleId:cycle.id,stockCount:0}}),2);
  const published=await post(repeat,{...payload,target:date(plus(target,14)),publish:true});assert.equal(published.status,201);assert.equal((await published.json()).published,true);
  await db.kitchen.update({where:{id:kitchen.id},data:{isAcceptingOrders:false}});
  assert.equal((await post(repeat,{...payload,target:date(plus(target,7)),publish:true})).status,409);
  const draft=await post(repeat,{...payload,target:date(plus(target,7))});assert.equal(draft.status,201);assert.equal((await draft.json()).published,false);
  assert.equal(await db.menu.count({where:{kitchenId:kitchen.id,serviceDate:{gte:plus(target,7)},isAvailable:false,stockCount:12}}),2);
  const createOrder=async(agentId,status)=>db.order.create({data:{orderNumber:"FIX-"+randomUUID(),customerId:customer.id,motherId:profile.id,kitchenId:kitchen.id,addressId:address.id,scheduledFor:today,subtotal:159,totalAmount:159,status,paymentStatus:"CAPTURED",delivery:{create:{agentId,status:status==="DELIVERED"?"DELIVERED":"ASSIGNED",deliveredAt:status==="DELIVERED"?today:null}},items:{create:{mealId:meal.id,mealName:meal.name,quantity:1,unitPrice:159,lineTotal:159}}},include:{delivery:true}});
  const [first,second,foreign,active]=await Promise.all([createOrder(agent.id,"DELIVERED"),createOrder(agent.id,"DELIVERED"),createOrder(agent2.id,"DELIVERED"),createOrder(agent.id,"DELIVERY_ASSIGNED")]);
  auth(rider);const save=(order,kind,favoriteValue=true)=>post(favorite,{deliveryId:order.delivery.id,kind,favorite:favoriteValue});
  assert.equal((await save(foreign,"KITCHEN")).status,409);assert.equal((await save(active,"CUSTOMER")).status,409);
  assert.equal((await save(first,"KITCHEN")).status,200);assert.equal((await save(second,"KITCHEN")).status,200);
  assert.equal((await save(first,"CUSTOMER")).status,200);assert.equal((await save(second,"CUSTOMER")).status,200);assert.equal((await save(first,"ORDER")).status,200);
  const data=await (await readFavourites(new Request("https://example.invalid/api"))).json();
  assert.equal(data.favorites.length,3);assert.equal(data.history.length,2);
  assert.equal(data.history.find(r=>r.deliveryId===second.delivery.id).favorites.length,2);
  for(const secret of [customer.id,customer.name,address.addressLine1,address.recipientName,foreign.delivery.id,active.delivery.id])assert(!JSON.stringify(data).includes(secret));
  assert.equal((await save(first,"CUSTOMER",false)).status,200);
  assert.equal(await db.riderFavourite.count({where:{agentId:agent.id}}),2);
  auth(otherRider);assert.equal((await save(first,"ORDER",false)).status,409);
  assert.equal((await (await readFavourites(new Request("https://example.invalid/api"))).json()).favorites.length,0);
  auth(customer);assert.equal((await readFavourites(new Request("https://example.invalid/api"))).status,403);
  assert.equal((await db.delivery.findUnique({where:{id:active.delivery.id}})).status,"ASSIGNED");
  assert.equal((await db.order.findUnique({where:{id:first.id}})).paymentStatus,"CAPTURED");
  // A declined/unaccepted assignment is not an active rider order.
  assert(!(await loadActiveWork(rider,true)).some(r=>r.id===active.id));
  assert((await loadActiveWork(rider,false)).some(r=>r.id===active.id));
  assert((await loadActiveWork(customer,true)).some(r=>r.id===active.id));
  // Partner ratings are owner scoped, and never return customer IDs.
  await db.rating.create({data:{orderId:first.id,authorId:customer.id,subjectId:rider.id,deliveryScore:4,comment:"Fixture delivery review"}});
  await db.rating.create({data:{orderId:first.id,authorId:customer.id,subjectId:mother.id,mealScore:5,comment:"Fixture food review"}});
  auth(rider);const rideReviews=await (await partnerFeedback()).json();assert.equal(rideReviews.rows[0].score,4);
  assert(!JSON.stringify(rideReviews).includes(customer.id));assert(!JSON.stringify(rideReviews).includes("Fixture food review"));
  auth(mother);const kitchenReviews=await (await partnerFeedback()).json();assert.equal(kitchenReviews.rows[0].score,5);
  auth(otherRider);assert.equal((await (await partnerFeedback()).json()).rows.length,0);
  auth(customer);assert.equal((await partnerFeedback()).status,403);

 }finally{delete globalThis.__repeatFixtureUser;hooks.deregister();await db.$disconnect();}
});
