import test from "node:test";
import assert from "node:assert/strict";
import {registerHooks} from "node:module";
import {postcodeReferencePoint} from "../lib/postcode-location";
import {customerDiscoveryLocation,catalogueDeliveryEligibility} from "../lib/customer-discovery-location";
import {customerFeedbackSummary} from "../lib/customer-feedback-summary";

test("postcode estimate is shared by customer catalogue only and exact pin overrides it",async()=>{
 const address={pinCode:"751018",locality:"Badagada",latitude:null,longitude:null};
 const near={latitude:20.30,longitude:85.85},far={latitude:20.7,longitude:85.85};
 const estimate=await customerDiscoveryLocation(address);
 assert.equal(estimate?.basis,"postcode_estimate");
 assert.deepEqual(catalogueDeliveryEligibility(estimate,near),{canDeliver:false,postcodeEligible:true});
 assert.deepEqual(catalogueDeliveryEligibility(estimate,far),{canDeliver:false,postcodeEligible:false});
 const pinned=await customerDiscoveryLocation({...address,...far});
 assert.equal(pinned?.basis,"saved_pin");
 assert.deepEqual(catalogueDeliveryEligibility(pinned,near),{canDeliver:false,postcodeEligible:false});
 assert.equal(await customerDiscoveryLocation({...address,pinCode:"788888",locality:"Test Locality"}),null);
 assert.equal(await customerDiscoveryLocation({...address,pinCode:"999999"},async()=>null),null);
});

test("actual kitchen and Pantry loaders agree for saved Badagada postcode without GPS",async()=>{
 process.env.DATABASE_URL="postgresql://fixture:fixture@127.0.0.1:1/fixture";
 const hook=registerHooks({resolve(name,ctx,next){if(name==="server-only")return {url:"data:text/javascript,export default {}",shortCircuit:true};return next(name,ctx);}});
 let address={label:"Home",locality:"Badagada",city:"Bhubaneswar",pinCode:"751018",latitude:null as null|number,longitude:null as null|number};
 const meal={id:"meal",name:"Dal rice",description:"Meal",oneTimeOnly:false,category:"VEGETARIAN",tier:"BASE",components:["Rice","Dal","Vegetable"],ingredients:[],allergens:[],price:69,kitchenNet:null,isAvailable:true,imageUrl:null};
 const k={id:"kitchen",createdAt:new Date(),name:"Fixture kitchen",locality:"Nearby",city:"Bhubaneswar",cuisine:"Odia",weeklyCookingLeadMinutes:60,operatingHours:null,latitude:20.30,longitude:85.85,marketplaceRadiusMeters:25000,verificationStatus:"APPROVED",isAcceptingOrders:true,mother:{rating:4.6,verificationStatus:"APPROVED",user:{name:"Cook",status:"ACTIVE"}},menus:[{id:"menu",mealPeriod:"LUNCH",serviceDate:new Date(Date.now()+86400000),deliveryTime:"12:30",stockCount:8,releasedSingleServings:0,meal}]};
 const p={id:"product",category:"PICKLES",meal:{...meal,kitchenId:k.id,kitchen:k},unitLabel:"250 g",stockCount:8,minimumQuantity:1,preparationMode:"MADE_TO_ORDER",preparationMinutes:30,storageInstructions:"Refrigerate",shelfLifeHours:48,readyUntil:null,isActive:true,updatedAt:new Date()};
 Object.assign(globalThis,{paustikPrisma:{user:{findUniqueOrThrow:async()=>({id:"fixture",identityOwnerId:null}),findMany:async()=>[{id:"fixture",motherProfile:null}]},address:{findFirst:async()=>address},favoriteKitchen:{findMany:async()=>[]},kitchen:{findMany:async()=>[k]},foodProduct:{findMany:async()=>[p]},deliveryAgentProfile:{findMany:async()=>[]}}});
 try{
  const {loadCustomerKitchenDiscovery}=await import("../lib/customer-kitchens");
  const {getProductCatalog,assertProductArea}=await import("../lib/food-marketplace");
  const discovery=await loadCustomerKitchenDiscovery("fixture",true);
  assert.equal(discovery.hasDeliveryPin,false);assert.equal(discovery.areaOperational,true);
  assert.equal(discovery.kitchens[0]?.postcodeEligible,true);assert.equal(discovery.kitchens[0]?.canDeliver,false);
  const pantry=await getProductCatalog("fixture",true);
  assert.equal(pantry.needsPin,true);assert.equal("postcodeEligible" in pantry.products[0]&&pantry.products[0].postcodeEligible,true);
  assert.equal(pantry.products[0]?.deliveryAvailable,false);assert.equal(pantry.products[0]?.serviceable,false);
  assert.throws(()=>assertProductArea(p as never,address),/delivery pin/);
  address={...address,latitude:20.7,longitude:85.85};
  const outside=await loadCustomerKitchenDiscovery("fixture",true);
  assert.equal(outside.hasDeliveryPin,true);assert.equal(outside.areaOperational,false);
  assert(outside.kitchens.every(k=>!k.canDeliver&&!k.postcodeEligible));
  assert((await getProductCatalog("fixture",true)).products.every(p=>!p.serviceable&&!("postcodeEligible" in p&&p.postcodeEligible)));
  address={...address,...postcodeReferencePoint("751018")!};
  const exact=await loadCustomerKitchenDiscovery("fixture",true);
  assert.equal(exact.hasDeliveryPin,true);assert.equal(exact.kitchens[0]?.canDeliver,true);
  assert.doesNotThrow(()=>assertProductArea(p as never,address));
 }finally{hook.deregister();Reflect.deleteProperty(globalThis,"paustikPrisma");delete process.env.DATABASE_URL;}
});

test("customer feedback excludes unrelated ratings, deduplicates and protects small cohorts",()=>{
 const row=(orderId:string,authorId:string,mealScore:number|null,deliveryScore:number|null,customerId=authorId)=>({orderId,authorId,mealScore,deliveryScore,order:{customerId}});
 const rows=[row("1","a",5,4),row("1","a",2,4),row("2","b",4,5),row("3","c",3,3),row("4","d",5,5,"different"),row("5","e",9,0)];
 assert.deepEqual(customerFeedbackSummary(rows),{food:{count:3,average:4},delivery:{count:3,average:4}});
 assert.deepEqual(customerFeedbackSummary(rows.slice(0,3)),{food:null,delivery:null});
});
