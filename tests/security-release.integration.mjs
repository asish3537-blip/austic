import {registerHooks} from "node:module";
import {randomUUID} from "node:crypto";
import assert from "node:assert/strict";
import test from "node:test";

test("address replay preserves snapshots; linked identities cannot discover or quote their own kitchen",async()=>{
 assert.equal(process.env.DATABASE_URL,"postgresql://test@127.0.0.1:5557/paustik_test");
 assert.equal(process.env.PAUSTIK_LOCAL_POSTGRES,"true");
 assert.ok(!process.env.VERCEL&&process.env.NODE_ENV!=="production");
 const hooks=registerHooks({resolve(name,ctx,next){
  if(name==="server-only")return {url:"data:text/javascript,export default {}",shortCircuit:true};
  if(name==="@/lib/auth"||name.endsWith("/lib/auth.ts"))return {url:"data:text/javascript,export async function getCurrentUser(){return globalThis.__securityFixtureUser}",shortCircuit:true};
  return next(name,ctx);
 }});
 const {prisma:db}=await import("../lib/prisma.ts");
 const addressApi=await import("../app/api/customer/address/location/route.ts");
 const quoteApi=await import("../app/api/checkout/quote/route.ts");
 const {loadCustomerKitchenDiscovery}=await import("../lib/customer-kitchens.ts");
 const {getProductCatalog}=await import("../lib/food-marketplace.ts");
 const request=(method,payload,path="/api")=>new Request("https://example.invalid"+path,{method,headers:{Origin:"https://example.invalid"},...(payload===undefined?{}:{body:JSON.stringify(payload)})});
 const unique=randomUUID().slice(0,12),city="Fixture "+unique;
 const createUser=(role,identityOwnerId=null,email=randomUUID()+"@example.invalid")=>db.user.create({data:{name:"Fixture",email,passwordHash:"disabled",role,status:"ACTIVE",identityOwnerId,emailVerifiedAt:new Date()}});
 const originalFetch=globalThis.fetch;
 globalThis.fetch=async()=>{throw new Error("External requests are not part of this isolated test");};
 try {
  const customer=await createUser("CUSTOMER"),own=await createUser("MOTHER",customer.id,customer.email),other=await createUser("MOTHER"),stranger=await createUser("CUSTOMER");
  globalThis.__securityFixtureUser=customer;
  const old={label:"Home",recipientName:"Test customer",phone:"9876543210",addressLine1:"12 Fixture Street",locality:"Fixture",city,pinCode:"751018",latitude:null,longitude:null};
  const oldAddress=await db.address.create({data:{...old,userId:customer.id,isDefault:true}});
  const pinned={...old,latitude:20.25,longitude:85.85};
  const pin=await addressApi.POST(request("POST",{addressId:oldAddress.id,latitude:pinned.latitude,longitude:pinned.longitude,consent:true}));
  assert.equal(pin.status,200);
  const {addressId}=await pin.json();assert.notEqual(addressId,oldAddress.id);
  // Same address saved concurrently must reuse the existing snapshot.
  const responses=await Promise.all([addressApi.PATCH(request("PATCH",pinned)),addressApi.PATCH(request("PATCH",{...pinned,addressLine1:"12  FIXTURE STREET"}))]);
  assert.deepEqual(responses.map(r=>r.status),[200,200]);
  const addresses=await db.address.findMany({where:{userId:customer.id}});
  assert.equal(addresses.length,2);assert.equal(addresses.filter(a=>a.isDefault).length,1);
  assert.equal(addresses.find(a=>a.id===oldAddress.id).latitude,null);
  assert.equal(addresses.find(a=>a.isDefault).id,addressId);
  const list=await addressApi.GET(request("GET",undefined,"/api?list=1"));
  const listJson=await list.json();assert.equal(listJson.addresses.length,1);assert.equal(listJson.addresses[0].id,addressId);
  for(const key of ["latitude","longitude","phone","addressLine2"])assert.equal(Object.hasOwn(listJson.addresses[0],key),false);
  globalThis.__securityFixtureUser=stranger;
  assert.equal((await addressApi.PUT(request("PUT",{id:addressId}))).status,404);
  assert.equal((await addressApi.POST(request("POST",{addressId,latitude:20,longitude:85,consent:true}))).status,404);
  globalThis.__securityFixtureUser=customer;
  const tomorrow=new Date();tomorrow.setUTCHours(0,0,0,0);tomorrow.setUTCDate(tomorrow.getUTCDate()+2);
  const createKitchen=async user=>{
   const mother=await db.motherProfile.create({data:{userId:user.id,cuisine:"Fixture",verificationStatus:"APPROVED"}});
   const kitchen=await db.kitchen.create({data:{motherId:mother.id,name:"Fixture "+randomUUID(),cuisine:"Fixture",addressLine1:old.addressLine1,locality:old.locality,city,pinCode:old.pinCode,verificationStatus:"APPROVED",isAcceptingOrders:true,latitude:20.25,longitude:85.85}});
   const meal=await db.meal.create({data:{kitchenId:kitchen.id,name:"Fixture meal",price:100,category:"VEGETARIAN",cuisine:"Fixture",oneTimeOnly:true}});
   const cycle=await db.menuCycle.create({data:{kitchenId:kitchen.id,startsOn:tomorrow,endsOn:tomorrow,name:"Fixture menu",status:"PUBLISHED"}});
   const menu=await db.menu.create({data:{kitchenId:kitchen.id,mealId:meal.id,cycleId:cycle.id,serviceDate:tomorrow,deliveryTime:"12:30",mealPeriod:"LUNCH",stockCount:5,isAvailable:true}});
   const productMeal=await db.meal.create({data:{kitchenId:kitchen.id,name:"Fixture product",price:100,category:"VEGETARIAN",cuisine:"Fixture",oneTimeOnly:true}});
   const product=await db.foodProduct.create({data:{mealId:productMeal.id,unitLabel:"250 g",stockCount:5,minimumQuantity:1,preparationMode:"MADE_TO_ORDER",preparationMinutes:30,storageInstructions:"Fixture",shelfLifeHours:48}});
   return {kitchen,menu,product};
  };
  const self=await createKitchen(own),foreign=await createKitchen(other);
  const discovery=await loadCustomerKitchenDiscovery(customer.id,true);
  assert(!discovery.kitchens.some(k=>k.id===self.kitchen.id));assert(discovery.kitchens.some(k=>k.id===foreign.kitchen.id));
  const catalogue=await getProductCatalog(customer.id,true);
  assert(!catalogue.products.some(p=>p.id===self.product.id));assert(catalogue.products.some(p=>p.id===foreign.product.id));
  const denied=await quoteApi.POST(request("POST",{menuIds:[self.menu.id],addressId,quantity:1}));
  assert.equal(denied.status,409);assert.match((await denied.json()).error,/own kitchen/);
  const allowed=await quoteApi.POST(request("POST",{menuIds:[foreign.menu.id],addressId,quantity:1}));
  assert.equal(allowed.status,200,JSON.stringify(await allowed.clone().json()));
 }finally{delete globalThis.__securityFixtureUser;globalThis.fetch=originalFetch;hooks.deregister();await db.$disconnect();}
});
