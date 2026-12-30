// Standalone regression against a fresh disposable loopback PostgreSQL database (latest migrations).
// DATABASE_URL=postgresql://test@127.0.0.1:5559/paustik_test PAUSTIK_LOCAL_POSTGRES=true NODE_ENV=test node --import tsx tests/grouped-cart-postgres.integration.mts
// Any provider fetch is intercepted; never connect this test to a production database.
import assert from "node:assert/strict";
import {registerHooks} from "node:module";
import {randomUUID,createHmac} from "node:crypto";
assert.equal(process.env.DATABASE_URL,"postgresql://test@127.0.0.1:5559/paustik_test");
assert.equal(process.env.PAUSTIK_LOCAL_POSTGRES,"true");
assert.ok(!process.env.VERCEL&&process.env.NODE_ENV!=="production");
const hooks=registerHooks({resolve(name,ctx,next){
 if(name==="server-only")return {url:"data:text/javascript,export default {}",shortCircuit:true};
 if(name==="@/lib/auth")return {url:"data:text/javascript,export async function getCurrentUser(){return globalThis.__isolatedUser}",shortCircuit:true};
 if(name==="@/lib/courier-offers")return {url:"data:text/javascript,"+encodeURIComponent("export function scheduleCourierOffers(){}; export {courierCovers} from "+JSON.stringify(new URL("../lib/courier-area.ts",import.meta.url).href)),shortCircuit:true};
 if(name==="@/lib/web-push"||name==="./web-push")return {url:"data:text/javascript,export function scheduleEntityPush(){};export async function sendPendingPush(){}",shortCircuit:true};
 return next(name,ctx)
}});
process.env.RAZORPAY_KEY_ID="rzp_test_fixture";process.env.RAZORPAY_KEY_SECRET="fixture-secret-never-real";process.env.RAZORPAY_WEBHOOK_SECRET="fixture-webhook-never-real";process.env.PAUSTIK_WEEKLY_CHECKOUT_TEST_ENABLED="1";
const suffix=randomUUID().replaceAll("-","");
 let providerRequests=0;globalThis.fetch=async (input,init)=>{
 const u=new URL(String(input));assert.equal(u.origin,"https://api.razorpay.com");
 providerRequests++;
 if(u.pathname==="/v1/orders"){const x=JSON.parse(String(init?.body));assert.equal(x.partial_payment,false);if(x.amount===56250)return Response.json({id:"order_weeklyfixture"+suffix,amount:56250,currency:"INR"});assert.equal(x.amount,35620);return Response.json({id:"order_fixture"+suffix,amount:35620,currency:"INR"});}
 if(u.pathname==="/v1/payments/pay_weeklyfixture"+suffix)return Response.json({id:"pay_weeklyfixture"+suffix,order_id:"order_weeklyfixture"+suffix,amount:56250,currency:"INR",status:"captured",captured:true});
 if(u.pathname==="/v1/payments/pay_fixture"+suffix)return Response.json({id:"pay_fixture"+suffix,order_id:"order_fixture"+suffix,amount:35620,currency:"INR",status:"captured",captured:true});
 throw Error("No network allowed: "+u.pathname)
};
const {prisma:db}=await import("../lib/prisma");
const {groupCheckout}=await import("../lib/grouped-checkout");
const {expireWeeklyMeal}=await import("../lib/weekly-meal-deadlines");
const {lockWallet}=await import("../lib/marketplace-rules");
const {pendingCartGroups}=await import("../lib/pending-customer-cart");
try{
 const create=(role:"CUSTOMER"|"MOTHER"|"DELIVERY_AGENT")=>db.user.create({data:{role,name:"Isolated fixture",email:randomUUID()+"@example.invalid",passwordHash:"disabled",emailVerifiedAt:new Date(),status:"ACTIVE"}});
 const [customer,mother,rider]=await Promise.all([create("CUSTOMER"),create("MOTHER"),create("DELIVERY_AGENT")]);
 const profile=await db.motherProfile.create({data:{userId:mother.id,cuisine:"Fixture",verificationStatus:"APPROVED"}});
 const loc={addressLine1:"Fixture",locality:"Fixture",city:"Bhubaneswar",pinCode:"751018",latitude:20.25,longitude:85.83};
 const kitchen=await db.kitchen.create({data:{...loc,motherId:profile.id,cuisine:"Fixture",name:"Fixture kitchen",verificationStatus:"APPROVED",isAcceptingOrders:true,deliveryFeePaise:2900}});
 const address=await db.address.create({data:{...loc,userId:customer.id,recipientName:"Fixture",phone:"9876543210"}});
 const riderProfile=await db.deliveryAgentProfile.create({data:{userId:rider.id,vehicleType:"Bicycle",verificationStatus:"APPROVED",isAvailable:true,serviceCity:loc.city,serviceLatitude:loc.latitude,serviceLongitude:loc.longitude}});
 const {riderShareCode,resolveRiderShareCode}=await import("../lib/rider-share-code");
 const {profileContact}=await import("../lib/profile-contact");
 const adminContact=await db.user.create({data:{role:"ADMIN",name:"Isolated admin",email:randomUUID()+"@example.invalid",passwordHash:"disabled",status:"ACTIVE"}});
 const contactCodes=await Promise.all([customer,mother,rider,adminContact].map(u=>profileContact(u)));
 assert.deepEqual(contactCodes.map(code=>code?.[0]),["C","M","S","A"]);
 assert.equal(contactCodes[2],riderShareCode(riderProfile.id));
 assert.equal(await profileContact({...customer,status:"SUSPENDED"}),null);
 const collision=await create("CUSTOMER");
 const otherContact=await create("CUSTOMER");
 await db.profileContactId.create({data:{userId:otherContact.id,code:"C"+riderShareCode(collision.id).slice(1)}});
 const concurrent=await Promise.all(Array.from({length:4},()=>profileContact(collision)));
 assert.ok(concurrent[0]&&concurrent[0]!=="C"+riderShareCode(collision.id).slice(1));
 assert.equal(new Set(concurrent).size,1);
 console.log("PASS four role contact IDs, existing rider ID, suspended profile, collision and concurrent retry");
 const shortCode=riderShareCode(riderProfile.id);assert.match(shortCode,/^S\d{6}[A-Z]$/);
 assert.equal(await db.$transaction(tx=>resolveRiderShareCode(tx,shortCode)),riderProfile.id);
 Object.assign(globalThis,{__isolatedUser:{id:mother.id,role:"MOTHER",status:"ACTIVE"}});
 const {POST:saveRider}=await import("../app/api/mother/delivery-management/route");
 const add=()=>saveRider(new Request("http://localhost/api/mother/delivery-management",{method:"POST",headers:{Origin:"http://localhost","Content-Type":"application/json"},body:JSON.stringify({action:"save",agentId:shortCode})}));
 assert.equal((await add()).status,200);assert.equal((await add()).status,200);
 assert.equal(await db.kitchenFavouriteRider.count({where:{kitchenId:kitchen.id,agentId:riderProfile.id}}),1);
 console.log("PASS short rider code database lookup and idempotent favourite save");
 const day=new Date(new Date(Date.now()+86400000).toISOString().slice(0,10)+"T00:00:00Z");
 const cycle=await db.menuCycle.create({data:{kitchenId:kitchen.id,name:"Fixture",startsOn:day,endsOn:day,status:"PUBLISHED"}});
 const ids={meal:[] as string[],product:[] as string[]};
 for(const kind of ["meal","product"] as const)for(let i=0;i<3;i++){
  const m=await db.meal.create({data:{kitchenId:kitchen.id,name:kind+" "+i,category:"VEGETARIAN",cuisine:"Fixture",price:110,oneTimeOnly:true}});
  const line=kind==="meal"?await db.menu.create({data:{cycleId:cycle.id,kitchenId:kitchen.id,mealId:m.id,serviceDate:day,deliveryTime:"12:30",mealPeriod:"LUNCH",stockCount:5}}):await db.foodProduct.create({data:{mealId:m.id,unitLabel:"pack",stockCount:5,preparationMode:"MADE_TO_ORDER",preparationMinutes:15,storageInstructions:"Keep cool",shelfLifeHours:24}});
  ids[kind].push(line.id);
 }
 const user={id:customer.id,name:customer.name,email:customer.email,emailVerifiedAt:customer.emailVerifiedAt,role:"CUSTOMER" as const,status:"ACTIVE" as const};
 Object.assign(globalThis,{__isolatedUser:user});
 const {GET:pendingGet}=await import("../app/api/customer/cart-pending/route");
 const {POST:payPost}=await import("../app/api/customer/razorpay/route");
 async function cart(){const r=await pendingGet();assert.equal(r.status,200);assert.equal(r.headers.get("cache-control"),"private, no-store");return (await r.json()).groups}
 const orders:string[]=[];
 for(const kind of ["meal","product"] as const){
  const selection={kind,lines:ids[kind].map(id=>({id,quantity:1})),addressId:address.id,skipWallet:true as const,cod:false as const,couponCode:"",...(kind==="product"?{scheduledFor:new Date(day.getTime()+7*3600000).toISOString()}:{})};
  const quote=await db.$transaction(tx=>groupCheckout(tx,user,selection));assert.ok("quoteId" in quote);
  if(!("quoteId" in quote))throw Error("No quote");
  const groupedTotal=kind==="meal"?356.2:372.2;
  assert.equal(quote.total,groupedTotal);
  const confirm={...selection,quoteId:quote.quoteId,scheduledFor:quote.scheduledFor};
  const createOrder=()=>db.$transaction(tx=>groupCheckout(tx,user,confirm),{timeout:12000});
  const [first,replay]=await Promise.all([createOrder(),createOrder()]);
  assert.ok("orderId" in first&&"orderId" in replay);
  if(!("orderId" in first)||!("orderId" in replay))throw Error("No order");
  assert.equal(first.orderId,replay.orderId);
  const order=await db.order.findUniqueOrThrow({where:{id:first.orderId},include:{items:true,payments:true,productRequest:true}});
  orders.push(order.id);assert.equal(order.items.length,3);assert.equal(order.payments.length,1);assert.equal(Number(order.payments[0].amount),groupedTotal);
  assert.equal(order.paymentStatus,"PENDING");
  const snap=order.policySnapshot as Record<string,number>;
  assert.equal(snap.deliveryPromoKitchenPaise,kind==="meal"?1090:290);assert.equal(snap.deliveryPromoPaustikPaise,kind==="meal"?1090:290);
  assert.equal(snap.deliveryValueBasisPaise,33000);assert.equal(snap.deliveryValueSavingPaise,kind==="meal"?180:580);
  assert.equal(Number(order.deliveryFee),kind==="meal"?17.2:33.2);
  assert.equal(await db.notification.count({where:{entityId:order.id,userId:mother.id}}),0);
  const rows=kind==="meal"?await db.menu.findMany({where:{id:{in:ids[kind]}}}):await db.foodProduct.findMany({where:{id:{in:ids[kind]}}});
  assert.ok(rows.every(r=>r.stockCount===4));
  console.log("PASS persisted",kind,"one order with 3 inventory lines, one capped pending payment; simultaneous retry identical");
 }
 const rows=await db.order.findMany({where:{customerId:user.id},include:{kitchen:true,items:true,productRequest:true,payments:true,subscription:{include:{mealPlan:true}}}});
 assert.equal(pendingCartGroups(rows,{onlineReady:true,weeklyReady:false,weeklyTest:false}).length,2);
 for(let i=0;i<orders.length;i++){
  const orderId=orders[i],kind=i===0?"meal":"product";
  const expire=()=>db.$transaction(async tx=>{await lockWallet(tx,user.id);return expireWeeklyMeal(tx,orderId,new Date(Date.now()+3*3600000));});
  assert.equal(await expire(),true);assert.equal(await expire(),false);
  const stock=kind==="meal"?await db.menu.findMany({where:{id:{in:ids[kind]}}}):await db.foodProduct.findMany({where:{id:{in:ids[kind]}}});
  assert.ok(stock.every(r=>r.stockCount===5));
  assert.equal(await db.cancellationRequest.count({where:{orderId}}),1);
  console.log("PASS persisted",kind,"expiry restores each inventory line once");
 }
 const closed=await db.order.findMany({where:{customerId:user.id},include:{kitchen:true,items:true,productRequest:true,payments:true,subscription:{include:{mealPlan:true}}}});
 assert.equal(pendingCartGroups(closed,{onlineReady:true,weeklyReady:false,weeklyTest:false}).length,0);
 console.log("PASS two unpaid groups disappeared from cart after cancellation; no provider calls");
 assert.equal((await cart()).length,0);
 const selection={kind:"meal" as const,lines:ids.meal.map(id=>({id,quantity:1})),addressId:address.id,skipWallet:true as const,cod:false as const,couponCode:""};
 const q=await db.$transaction(tx=>groupCheckout(tx,user,selection));if(!("quoteId" in q))throw Error("No quote");
 const order=await db.$transaction(tx=>groupCheckout(tx,user,{...selection,quoteId:q.quoteId,scheduledFor:q.scheduledFor}));if(!("orderId" in order))throw Error("No order");
 assert.equal((await cart()).length,1);assert.equal((await cart())[0].days[0].items.length,3);
 const other=await create("CUSTOMER");Object.assign(globalThis,{__isolatedUser:{id:other.id,name:other.name,email:other.email,status:"ACTIVE",role:"CUSTOMER"}});
 assert.equal((await cart()).length,0);Object.assign(globalThis,{__isolatedUser:user});
 const post=(x:object)=>payPost(new Request("http://localhost/api/customer/razorpay",{method:"POST",headers:{Origin:"http://localhost","Content-Type":"application/json"},body:JSON.stringify(x)}));
 const checkout=await post({action:"checkout",orderId:order.orderId});assert.equal(checkout.status,200);
 assert.equal((await checkout.json()).amount,35620);
 const sig=createHmac("sha256",process.env.RAZORPAY_KEY_SECRET!).update("order_fixture"+suffix+"|pay_fixture"+suffix).digest("hex");
 for(let i=0;i<2;i++){
  const r=await post({action:"confirm",orderId:order.orderId,paymentId:"pay_fixture"+suffix,signature:sig});
  assert.equal(r.status,200);assert.equal((await r.json()).paid,true);
 }
 assert.equal(await db.paymentLedgerEntry.count({where:{orderId:order.orderId,category:"CUSTOMER_CHARGE"}}),1);
 assert.equal((await db.order.findUniqueOrThrow({where:{id:order.orderId}})).paymentStatus,"CAPTURED");
 assert.equal((await cart()).length,0);assert.equal(providerRequests,3);
 console.log("PASS real database and payment confirm route: mocked captured payment, one ledger entry despite replay, private cart cleared, other customer cannot see reservation");
 const weeklyCustomer=await db.user.create({data:{role:"CUSTOMER",name:"Isolated weekly fixture",email:randomUUID()+"@paustik.invalid",passwordHash:"disabled",status:"ACTIVE"}});
 await db.address.create({data:{...loc,latitude:loc.latitude+20/111.1949,userId:weeklyCustomer.id,recipientName:"Fixture older",phone:"9876543210",isDefault:false,createdAt:new Date(Date.now()-86400000)}});
 const weeklyAddress=await db.address.create({data:{...loc,userId:weeklyCustomer.id,recipientName:"Fixture",phone:"9876543210"}});
 const cycle2=await db.menuCycle.create({data:{kitchenId:kitchen.id,name:"Weekly pricing fixture",startsOn:day,endsOn:new Date(day.getTime()+2*86400000),status:"PUBLISHED"}});
 const weeklyMenuIds=[];
 for(let i=0;i<3;i++){
  const m=await db.meal.create({data:{kitchenId:kitchen.id,name:"Weekly meal "+i,category:"VEGETARIAN",tier:"BASE",cuisine:"Fixture",price:180,oneTimeOnly:false}});
  const menu=await db.menu.create({data:{cycleId:cycle2.id,kitchenId:kitchen.id,mealId:m.id,serviceDate:new Date(day.getTime()+i*86400000),deliveryTime:"12:30",mealPeriod:"LUNCH",stockCount:5}});
  weeklyMenuIds.push(menu.id);
 }
 Object.assign(globalThis,{__isolatedUser:{id:weeklyCustomer.id,name:weeklyCustomer.name,email:weeklyCustomer.email,role:"CUSTOMER",status:"ACTIVE"}});
 const {POST:quotePost}=await import("../app/api/checkout/quote/route");
 const {POST:subPost}=await import("../app/api/customer/subscriptions/route");
 const request=(url:string,body:unknown)=>new Request("http://localhost"+url,{method:"POST",headers:{Origin:"http://localhost","Content-Type":"application/json"},body:JSON.stringify(body)});
 const planInput={menuIds:weeklyMenuIds,quantity:1,addressId:weeklyAddress.id,skipWallet:true,couponCode:""};
 const pq=await quotePost(request("/api/checkout/quote",{...planInput,addressId:undefined}));assert.equal(pq.status,200,JSON.stringify(await pq.clone().json()));
 const quoted=await pq.json();assert.equal(quoted.addressId,weeklyAddress.id);assert.equal(quoted.distanceKm,0);assert.equal(quoted.total,562.5);assert.deepEqual(quoted.delivery,[4.5,4.5,4.5]);assert.equal(quoted.deliveryValueSavingsPaise,7350);
 const createdPlan=await subPost(request("/api/customer/subscriptions",{...planInput,quoteId:quoted.quoteId}));
 assert.equal(createdPlan.status,201,JSON.stringify(await createdPlan.clone().json()));
 const sub=await createdPlan.json();const subscription={id:sub.subscriptionId};
 const days=await db.order.findMany({where:{subscriptionId:subscription.id}});
 assert.equal(days.length,3);
 for(const o of days){const snapshot=o.policySnapshot as Record<string,number>;assert.equal(snapshot.deliveryValueBasisPaise,54000);assert.equal(snapshot.deliveryPromoKitchenPaise,1225);assert.equal(snapshot.deliveryPromoPaustikPaise,1225);assert.equal(Number(o.totalAmount),187.5);}
 const [weeklyGroup]=await cart();assert.equal(weeklyGroup.days.length,3);assert.equal(weeklyGroup.amountDue,562.5);assert.equal(weeklyGroup.payable,true);
 const {POST:weeklyPost}=await import("../app/api/customer/weekly-payment/route");
 const week=(x:object)=>weeklyPost(new Request("http://localhost/api/customer/weekly-payment",{method:"POST",headers:{Origin:"http://localhost","Content-Type":"application/json"},body:JSON.stringify(x)}));
 const w=await week({action:"checkout",subscriptionId:subscription.id});assert.equal(w.status,200);assert.equal((await w.json()).amount,56250);
 const wsig=createHmac("sha256",process.env.RAZORPAY_KEY_SECRET!).update("order_weeklyfixture"+suffix+"|pay_weeklyfixture"+suffix).digest("hex");
 for(let i=0;i<2;i++){const r=await week({action:"confirm",subscriptionId:subscription.id,providerOrderId:"order_weeklyfixture"+suffix,paymentId:"pay_weeklyfixture"+suffix,signature:wsig});assert.equal(r.status,200);assert.equal((await r.json()).paid,true);}
 assert.equal(await db.weeklyPayment.count({where:{subscriptionId:subscription.id}}),1);
 assert.equal(await db.order.count({where:{subscriptionId:subscription.id,paymentStatus:"CAPTURED"}}),3);
 assert.equal(await db.paymentLedgerEntry.count({where:{order:{subscriptionId:subscription.id},category:"CUSTOMER_CHARGE"}}),3);
 assert.equal((await cart()).length,0);assert.equal(providerRequests,6);
 console.log("PASS three-day plan paid through one mocked gateway order and capture, three day allocations, one cart entry removed");
}finally{await db.$disconnect();hooks.deregister()}
