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
 if(name==="next/headers")return {url:"data:text/javascript,"+encodeURIComponent("export async function cookies(){return {get:name=>({value:globalThis.__jar.get(globalThis.__isolatedUser?.id)}),set:(name,value)=>globalThis.__jar.set(globalThis.__isolatedUser.id,value)}};export async function headers(){return new Headers()}"),shortCircuit:true};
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
const jar=new Map<string,string>();Object.assign(globalThis,{__jar:jar});
const auth=await import("../lib/auth");
type SessionFixture = {id:string;role:string;adminAuthVersion:number};
const isolatedGlobal=globalThis as typeof globalThis & {__isolatedUser?:unknown};
const issue=async(u:SessionFixture)=>{
 const prev=isolatedGlobal.__isolatedUser;Object.assign(globalThis,{__isolatedUser:u});
 if(u.role==="ADMIN")await db.adminAuthenticator.create({data:{userId:u.id,enabledAt:new Date(),encryptedSecret:"test-fixture-disabled"}});
 await auth.createSession(u.id,u.adminAuthVersion);assert.equal((await auth.getCurrentUser())?.id,u.id);
 Object.assign(globalThis,{__isolatedUser:prev});
};
 for(const u of [customer,mother,rider])await issue(u);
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
 const other=await create("CUSTOMER");await issue(other);Object.assign(globalThis,{__isolatedUser:{id:other.id,name:other.name,email:other.email,status:"ACTIVE",role:"CUSTOMER"}});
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
 await issue(weeklyCustomer);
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

 process.env.PAUSTIK_COMBINED_MEALS="1";
 const {POST:bookingPost}=await import("../app/api/meal-bookings/route");
 const act=async(u:{id:string},a:{action:string;[key:string]:unknown})=>{
  const prev=isolatedGlobal.__isolatedUser;Object.assign(globalThis,{__isolatedUser:u});
  try{const res=await bookingPost(request("/api/meal-bookings",a));const data=await res.json();if(!res.ok)throw Error("booking "+a.action+" "+res.status+" "+data.error);return data}
  finally{Object.assign(globalThis,{__isolatedUser:prev})}
 };
 const mix={lines:[...weeklyMenuIds.map(id=>({id,quantity:1,plan:true})),{id:ids.meal[0],quantity:1,plan:false}],addressId:weeklyAddress.id,wallet:false,mode:"prepaid" as const,coupon:""};
 const qmix=await act(weeklyCustomer,{action:"quote",selection:mix});
 assert.ok("summary" in qmix&&qmix.summary&&qmix.revision);
 assert.equal(qmix.summary.trips.length,3);assert.equal(qmix.summary.platform,900);
 assert.equal(qmix.summary.trips[0].meals.length,2);
 const bookId=randomUUID();
 const requestMix={action:"request" as const,id:bookId,revision:qmix.revision,selection:mix};
 await act(weeklyCustomer,requestMix);await act(weeklyCustomer,requestMix);
 await assert.rejects(act(weeklyCustomer,{action:"place",id:bookId}));
 await assert.rejects(act(rider,{action:"accept",id:bookId}));
 await act(mother,{action:"accept",id:bookId});
 await assert.rejects(act(customer,{action:"place",id:bookId}));
 await act(weeklyCustomer,{action:"place",id:bookId});
 await act(weeklyCustomer,{action:"place",id:bookId});
 const pendingMix=await cart();assert.equal(pendingMix.length,1);assert.equal(pendingMix[0].payable,true);
 const sumMix=qmix.summary.due;
 let newOrders=0, captureAttempts=0, capturedMix=false;
 globalThis.fetch=async(input,init)=>{
   const url=new URL(String(input));assert.equal(url.origin,"https://api.razorpay.com");
   if(url.pathname==="/v1/orders"){newOrders++;const payload=JSON.parse(String(init?.body));assert.equal(payload.amount,sumMix);return Response.json({id:"order_mixed"+suffix,amount:sumMix,currency:"INR"});}
   if(url.pathname==="/v1/payments/pay_mixed"+suffix+"/capture"){
     captureAttempts++;
     assert.equal(JSON.parse(String(init?.body)).amount,sumMix);
     if(captureAttempts===1)throw Error("simulated provider timeout");
     capturedMix=true;
   }else assert.equal(url.pathname,"/v1/payments/pay_mixed"+suffix);
   return Response.json({id:"pay_mixed"+suffix,order_id:"order_mixed"+suffix,status:capturedMix?"captured":"authorized",captured:capturedMix,amount:sumMix,currency:"INR"});
 };
 for(let n=0;n<2;n++)assert.equal((await week({action:"checkout",subscriptionId:bookId})).status,200);
 assert.equal(newOrders,1);
 // The webhook can arrive before the browser callback, more than once, and out of order.
 const {POST:receiveWeekly}=await import("../app/api/payments/razorpay/webhook/route");
 const weeklySecret=randomUUID()+randomUUID();
 process.env.RAZORPAY_WEEKLY_WEBHOOK_SECRET=weeklySecret;
 const sendWeekly=(event:string,key=weeklySecret)=>{
   const raw=JSON.stringify({event,payload:{payment:{entity:{
     id:"pay_mixed"+suffix,order_id:"order_mixed"+suffix,amount:sumMix,currency:"INR"
   }}}});
   return receiveWeekly(new Request("https://paustik.invalid/api/payments/razorpay/webhook?flow=weekly",{
     method:"POST",body:raw,headers:{"content-type":"application/json",
       "x-razorpay-signature":createHmac("sha256",key).update(raw).digest("hex")}
   }));
 };
 const confirmedMix=()=>db.order.count({where:{subscriptionId:bookId,status:"CONFIRMED",paymentStatus:"CAPTURED"}});
 assert.equal((await sendWeekly("payment.captured",process.env.RAZORPAY_WEBHOOK_SECRET!)).status,401);
 assert.equal(await confirmedMix(),0);
 assert.equal((await sendWeekly("payment.authorized")).status,503);
 assert.equal(await confirmedMix(),0);
 assert.equal(captureAttempts,1);
 for(const event of ["payment.authorized","payment.captured","payment.captured","payment.authorized"]){
   assert.equal((await sendWeekly(event)).status,200);
   assert.equal(await confirmedMix(),3);
 }
 assert.equal(captureAttempts,2);
 console.log("PASS signed weekly webhook capture timeout, retry, wrong secret, duplicate and delayed events");
 const signatureMix=createHmac("sha256",process.env.RAZORPAY_KEY_SECRET!).update("order_mixed"+suffix+"|pay_mixed"+suffix).digest("hex");
 for(let n=0;n<2;n++)assert.equal((await (await week({action:"confirm",subscriptionId:bookId,providerOrderId:"order_mixed"+suffix,paymentId:"pay_mixed"+suffix,signature:signatureMix})).json()).paid,true);
 const entries=await db.paymentLedgerEntry.findMany({where:{order:{subscriptionId:bookId},category:"CUSTOMER_CHARGE"}});
 assert.equal(entries.length,3);assert.equal(entries.reduce((a,e)=>a+Math.round(Number(e.amount)*100),0),sumMix);
 assert.equal(await db.order.count({where:{subscriptionId:bookId,status:"CONFIRMED",paymentStatus:"CAPTURED"}}),3);
 console.log("PASS mixed plan plus single, acceptance gate, role denial, one mocked checkout, replay, three deliveries, ledger paise",sumMix);

 const podSelection={...mix,mode:"delivery" as const};
 const podQuote=await act(weeklyCustomer,{action:"quote",selection:podSelection});
 assert.ok("summary" in podQuote&&podQuote.summary&&podQuote.revision);
 assert.equal(podQuote.summary.extra,1500);
 const podId=randomUUID();
 await act(weeklyCustomer,{action:"request",selection:podSelection,id:podId,revision:podQuote.revision});
 await act(mother,{action:"accept",id:podId});
 await act(weeklyCustomer,{action:"place",id:podId});
 const podRows=await db.order.findMany({where:{policySnapshot:{path:["bookingId"],equals:podId}},include:{payments:true}});
 assert.equal(podRows.length,3);assert.equal(podRows.reduce((n,o)=>n+Math.round(Number(o.totalAmount)*100),0),podQuote.summary.total);
 for(const o of podRows){
  assert.equal(o.status,"CONFIRMED");assert.equal(o.paymentStatus,"PENDING");assert.equal(o.payments.length,1);
  assert.equal((await post({action:"checkout",orderId:o.id})).status,409);
 }
 console.log("PASS three QR-payable trips with 500 paise each and pre-pickup payment denied");
 // Each rider QR resolves to a customer-owned trip with its own exact merchant amount.
 const trip=podRows[0],tripAmount=Math.round(Number(trip.totalAmount)*100);
 await db.order.update({where:{id:trip.id},data:{status:"OUT_FOR_DELIVERY"}});
 const deliveryQA=await db.delivery.create({data:{orderId:trip.id,agentId:riderProfile.id,status:"OUT_FOR_DELIVERY",pickupAt:new Date(),acceptedAt:new Date(),handoverNonce:randomUUID()}});
 const {verifyTripBalance}=await import("../lib/cod");
 const walletTrip=podRows[1];
 const remaining=walletTrip.totalAmount.minus(1);
 await db.walletLedgerEntry.create({data:{userId:weeklyCustomer.id,orderId:walletTrip.id,direction:"DEBIT",amount:1,currency:"INR",
  reference:"cod-wallet:"+walletTrip.id,description:"Isolated allocation check",metadata:{method:"COD_WALLET",remainingPaise:remaining.mul(100).toNumber()}}});
 await db.$transaction(tx=>verifyTripBalance(tx,walletTrip,{currency:"INR",amount:remaining}));
 await assert.rejects(db.$transaction(tx=>verifyTripBalance(tx,walletTrip,{currency:"INR",amount:remaining.minus(1)})));
 await assert.rejects(db.$transaction(tx=>verifyTripBalance(tx,{...walletTrip,customerId:other.id},{currency:"INR",amount:remaining})));
 await db.walletLedgerEntry.delete({where:{reference:"cod-wallet:"+walletTrip.id}});
 process.env.AUTH_SECRET=randomUUID()+randomUUID();
 const {PATCH:deliver}=await import("../app/api/delivery/jobs/[deliveryId]/route");
 const {deliveryHandoverCode}=await import("../lib/delivery-handover");
 const otp=deliveryHandoverCode(deliveryQA.id,deliveryQA.handoverNonce!);
 const handover=async(actor:{id:string},code:string)=>{
  const prev=isolatedGlobal.__isolatedUser;Object.assign(globalThis,{__isolatedUser:actor});
  try{return await deliver(new Request("http://localhost/api/delivery/jobs/"+deliveryQA.id,{method:"PATCH",headers:{Origin:"http://localhost","Content-Type":"application/json"},body:JSON.stringify({method:"OTP",otp:code,status:"DELIVERED"})}),{params:Promise.resolve({deliveryId:deliveryQA.id})})}
  finally{Object.assign(globalThis,{__isolatedUser:prev})}
 };
 assert.equal((await handover(weeklyCustomer,otp)).status,403);
 assert.equal((await handover(rider,otp)).status,409);
 const tripCheckout=()=>post({action:"checkout",orderId:trip.id});
 const originalActor=isolatedGlobal.__isolatedUser;
 Object.assign(globalThis,{__isolatedUser:rider});assert.equal((await tripCheckout()).status,403);
 Object.assign(globalThis,{__isolatedUser:other});assert.equal((await tripCheckout()).status,409);
 Object.assign(globalThis,{__isolatedUser:originalActor});
 let tripCalls=0,verifiedAmount=tripAmount-1;
 const providerTrip="order_trip"+suffix,payTrip="pay_trip"+suffix;
 globalThis.fetch=async(input,init)=>{
  const url=new URL(String(input));assert.equal(url.origin,"https://api.razorpay.com");
  if(url.pathname==="/v1/orders"){
   const payload=JSON.parse(String(init?.body));assert.equal(payload.amount,tripAmount);assert.equal(payload.partial_payment,false);tripCalls++;
   return Response.json({id:providerTrip,amount:tripAmount,currency:"INR"});
  }
  assert.equal(url.pathname,"/v1/payments/"+payTrip);
  return Response.json({id:payTrip,order_id:providerTrip,status:"captured",captured:true,amount:verifiedAmount,currency:"INR"});
 };
 await db.payment.update({where:{id:trip.payments[0].id},data:{amount:(tripAmount-1)/100}});
 assert.equal((await tripCheckout()).status,409);assert.equal(tripCalls,0);
 await db.payment.update({where:{id:trip.payments[0].id},data:{amount:tripAmount/100}});
 for(let n=0;n<2;n++)assert.equal((await (await tripCheckout()).json()).amount,tripAmount);
 assert.equal(tripCalls,1);
 const tripSignature=createHmac("sha256",process.env.RAZORPAY_KEY_SECRET!).update(providerTrip+"|"+payTrip).digest("hex");
 const verifyTrip=()=>post({action:"confirm",orderId:trip.id,paymentId:payTrip,signature:tripSignature});
 assert.equal((await verifyTrip()).status,409);
 assert.equal((await db.order.findUniqueOrThrow({where:{id:trip.id}})).paymentStatus,"PENDING");
 verifiedAmount=tripAmount;
 for(let n=0;n<2;n++)assert.equal((await (await verifyTrip()).json()).paid,true);
 assert.equal((await tripCheckout()).status,409);
 assert.equal(await db.paymentLedgerEntry.count({where:{orderId:trip.id,category:"CUSTOMER_CHARGE"}}),1);
 assert.equal(await db.order.count({where:{id:{in:podRows.map(t=>t.id)},paymentStatus:"PENDING"}}),2);
 assert.equal((await handover(rider,otp==="000000"?"111111":"000000")).status,400);
 const okDelivery=await handover(rider,otp);assert.equal(okDelivery.status,200,JSON.stringify(await okDelivery.json()));
 assert.equal((await handover(rider,otp)).status,200);
 assert.equal(await db.orderEvent.count({where:{orderId:trip.id,status:"DELIVERED"}}),1);
 assert.equal((await db.deliveryAgentProfile.findUniqueOrThrow({where:{id:riderProfile.id}})).completedDeliveries,1);
 assert.equal((await db.delivery.findUniqueOrThrow({where:{id:deliveryQA.id}})).handoverNonce,null);
 console.log("PASS database sessions + booking API + OTP handover after verified trip only");
 console.log("PASS post-pickup trip, role and amount checks, duplicate collection blocked, other trips outstanding");
 const single={...mix,lines:[mix.lines[3]]};
 const one=await act(weeklyCustomer,{action:"quote",selection:single});
 assert.ok("revision" in one&&one.revision&&one.summary);
 const rejected=randomUUID();
 await act(weeklyCustomer,{action:"request",selection:single,revision:one.revision,id:rejected});
 await act(mother,{action:"decline",id:rejected});
 await assert.rejects(act(weeklyCustomer,{action:"place",id:rejected}));
 const lateId=randomUUID();
 await act(weeklyCustomer,{action:"request",selection:single,revision:one.revision,id:lateId});
 await act(mother,{action:"accept",id:lateId});
 const inventory=await db.menu.findUniqueOrThrow({where:{id:ids.meal[0]}});
 await db.menu.update({where:{id:inventory.id},data:{stockCount:0}});
 await assert.rejects(act(weeklyCustomer,{action:"place",id:lateId}));
 assert.equal(await db.order.count({where:{subscriptionId:lateId}}),0);
 await db.menu.update({where:{id:inventory.id},data:{stockCount:inventory.stockCount}});
 await act(weeklyCustomer,{action:"place",id:lateId});
 const mealStock=async()=> (await db.menu.findUniqueOrThrow({where:{id:inventory.id}})).stockCount;
 assert.equal(await mealStock(),inventory.stockCount);
 const lateAmount=one.summary.due;
 let failed=true;
 globalThis.fetch=async(input,init)=>{
   const url=new URL(String(input));assert.equal(url.origin,"https://api.razorpay.com");
   if(url.pathname==="/v1/orders"){assert.equal(JSON.parse(String(init?.body)).amount,lateAmount);return Response.json({id:"order_late"+suffix,amount:lateAmount,currency:"INR"});}
   assert.equal(url.pathname,"/v1/payments/pay_late"+suffix);
   return Response.json({id:"pay_late"+suffix,order_id:"order_late"+suffix,status:failed?"failed":"captured",captured:!failed,amount:lateAmount,currency:"INR"});
 };
 assert.equal((await week({action:"checkout",subscriptionId:lateId})).status,200);
 const {recordWeeklyReceipt}=await import("../lib/weekly-payment");
 const settleLate=()=>recordWeeklyReceipt("order_late"+suffix,"pay_late"+suffix,db);
 assert.equal((await settleLate())?.paid,false);
 await db.order.updateMany({where:{subscriptionId:lateId},data:{weeklyPaymentDueAt:new Date(Date.now()-60000)}});
 failed=false;
 await settleLate();await settleLate();
 assert.equal(await db.orderSourceRefund.count({where:{providerPaymentId:"pay_late"+suffix}}),1);
 assert.equal(await db.order.count({where:{subscriptionId:lateId,status:"CANCELLED"}}),1);
 assert.equal((await db.menu.findUniqueOrThrow({where:{id:inventory.id}})).stockCount,inventory.stockCount);
 console.log("PASS decline, stock conflict, one-time checkout, provider failure, late capture and one refund intent on replay");

 // Real database/API verification of mixed Pantry and meal reservations. All provider calls remain intercepted.
 const pantryMix={...single,lines:[single.lines[0],{id:ids.product[0],kind:"product",quantity:1,plan:false},{id:ids.product[1],kind:"product",quantity:1,plan:false,scheduledFor:new Date(day.getTime()+86400000+7*3600000).toISOString()}]};
 const pantryStart=await db.foodProduct.findMany({where:{id:{in:ids.product.slice(0,2)}},orderBy:{id:"asc"}});
 const pantryQuote=await act(weeklyCustomer,{action:"quote",selection:pantryMix});
 assert.equal(pantryQuote.summary.trips.length,2);assert.equal(pantryQuote.summary.trips[0].meals.length,2);assert.equal(pantryQuote.summary.platform,900);
 assert.ok(pantryQuote.selection.lines.filter((l:{kind?:string})=>l.kind==="product").every((l:{scheduledFor?:string})=>l.scheduledFor));
 const pantryId=randomUUID();
 await act(weeklyCustomer,{action:"request",id:pantryId,revision:pantryQuote.revision,selection:pantryQuote.selection});
 await act(mother,{action:"accept",id:pantryId});
 await act(weeklyCustomer,{action:"place",id:pantryId});await act(weeklyCustomer,{action:"place",id:pantryId});
 const pantryOrders=await db.order.findMany({where:{subscriptionId:pantryId},include:{items:true,productRequest:true,payments:true},orderBy:{scheduledFor:"asc"}});
 assert.equal(pantryOrders.length,2);assert.equal(pantryOrders[0].items.length,2);assert.equal(pantryOrders[1].productRequest?.status,"BOOKING_PENDING");
 assert.ok(pantryOrders.every(o=>o.status==="ORDER_PLACED"&&o.paymentStatus==="PENDING"));
 const after=await db.foodProduct.findMany({where:{id:{in:ids.product.slice(0,2)}},orderBy:{id:"asc"}});assert.deepEqual(after.map(p=>p.stockCount),pantryStart.map(p=>p.stockCount-1));
 const {loadCustomerActivity}=await import("../lib/customer-activity");
 const activity=await loadCustomerActivity(weeklyCustomer.id,1,false),purchases=await loadCustomerActivity(weeklyCustomer.id,1,true);
 assert.equal(activity[3].filter(o=>o.subscriptionId===pantryId).length,2);
 assert.equal(purchases[3].filter(o=>o.subscriptionId===pantryId).length,0);
 assert.equal(await mealStock(),inventory.stockCount);
 const pantryDue=pantryQuote.summary.due;let pantryCreates=0;
 globalThis.fetch=async(input,init)=>{
  const url=new URL(String(input));assert.equal(url.origin,"https://api.razorpay.com");
  if(url.pathname==="/v1/orders"){pantryCreates++;assert.equal(JSON.parse(String(init?.body)).amount,pantryDue);return Response.json({id:"order_pantry"+suffix,amount:pantryDue,currency:"INR"});}
  assert.equal(url.pathname,"/v1/payments/pay_pantry"+suffix);return Response.json({id:"pay_pantry"+suffix,order_id:"order_pantry"+suffix,status:"captured",captured:true,amount:pantryDue,currency:"INR"});
 };
 assert.equal((await week({action:"checkout",subscriptionId:pantryId})).status,200);assert.equal((await week({action:"checkout",subscriptionId:pantryId})).status,200);assert.equal(pantryCreates,1);
 for(let i=0;i<2;i++)assert.equal((await recordWeeklyReceipt("order_pantry"+suffix,"pay_pantry"+suffix,db))?.paid,true);
 assert.equal(await mealStock(),inventory.stockCount-1);
 console.log("PASS no pending portion hold and exactly one allocation after replay");
 assert.equal(await db.order.count({where:{subscriptionId:pantryId,status:"CONFIRMED",paymentStatus:"CAPTURED"}}),2);
 assert.equal((await db.productRequest.findUniqueOrThrow({where:{id:pantryOrders[1].productRequest!.id}})).status,"CONFIRMED");
 const pantryLedger=await db.paymentLedgerEntry.findMany({where:{order:{subscriptionId:pantryId},category:"CUSTOMER_CHARGE"}});
 assert.equal(pantryLedger.length,2);assert.equal(pantryLedger.reduce((sum,e)=>sum+Math.round(Number(e.amount)*100),0),pantryDue);
 console.log("PASS mixed meal+Pantry: two groups, one mocked gateway order, duplicate receipt, product stock, marker and ledger");
 const beforeExpiry=await db.foodProduct.findMany({where:{id:{in:ids.product.slice(0,2)}},orderBy:{id:"asc"}});
 const expiryQuote=await act(weeklyCustomer,{action:"quote",selection:pantryMix}),expiryId=randomUUID();
 await act(weeklyCustomer,{action:"request",id:expiryId,revision:expiryQuote.revision,selection:expiryQuote.selection});
 await act(mother,{action:"accept",id:expiryId});await act(weeklyCustomer,{action:"place",id:expiryId});
 const expiryOrders=await db.order.findMany({where:{subscriptionId:expiryId},include:{productRequest:true}});
 await db.$transaction(async tx=>{await lockWallet(tx,weeklyCustomer.id);for(const o of expiryOrders){assert.equal(await expireWeeklyMeal(tx,o.id,new Date(),true),true);assert.equal(await expireWeeklyMeal(tx,o.id,new Date(),true),false);}});
 const restored=await db.foodProduct.findMany({where:{id:{in:ids.product.slice(0,2)}},orderBy:{id:"asc"}});
 assert.deepEqual(restored.map(p=>p.stockCount),beforeExpiry.map(p=>p.stockCount));
 const marker=expiryOrders.find(o=>o.productRequest)?.productRequest;
 assert.equal((await db.productRequest.findUniqueOrThrow({where:{id:marker!.id}})).status,"CANCELLED");
 console.log("PASS unpaid mixed reservation stock restoration once and Pantry marker cancellation");

 const raceQuote=await act(weeklyCustomer,{action:"quote",selection:single}),raceId=randomUUID();
 await act(weeklyCustomer,{action:"request",id:raceId,selection:raceQuote.selection,revision:raceQuote.revision});
 await act(mother,{action:"accept",id:raceId});
 await act(weeklyCustomer,{action:"place",id:raceId});
 const raceAmount=raceQuote.summary.due;
 globalThis.fetch=async input=>{
  const url=new URL(String(input));assert.equal(url.origin,"https://api.razorpay.com");
  if(url.pathname==="/v1/orders")return Response.json({id:"order_race"+suffix,amount:raceAmount,currency:"INR"});
  assert.equal(url.pathname,"/v1/payments/pay_race"+suffix);
  return Response.json({id:"pay_race"+suffix,order_id:"order_race"+suffix,status:"captured",captured:true,amount:raceAmount,currency:"INR"});
 };
 assert.equal((await week({action:"checkout",subscriptionId:raceId})).status,200);
 await db.menu.update({where:{id:inventory.id},data:{stockCount:0}});
 for(let replay=0;replay<2;replay++){
  const receipt=await recordWeeklyReceipt("order_race"+suffix,"pay_race"+suffix,db);
  assert.equal(receipt&&"refundPending" in receipt&&receipt.refundPending,true);
 }
 const reload=await week({action:"reconcile",subscriptionId:raceId});
 assert.equal(reload.status,200);
 assert.equal((await reload.json()).refundPending,true);
 assert.equal(await mealStock(),0);
 assert.equal(await db.order.count({where:{subscriptionId:raceId,status:"CANCELLED"}}),1);
 assert.equal(await db.orderSourceRefund.count({where:{providerPaymentId:"pay_race"+suffix}}),1);
 console.log("PASS lost capacity cancels without inventing stock and queues one refund on replay");

 await db.menu.update({where:{id:inventory.id},data:{stockCount:25}});
 process.env.PAUSTIK_ORDER_WALLET_REFUNDS="false";
 await assert.rejects(act(weeklyCustomer,{action:"quote",selection:{...single,serviceWallet:true}}));
 process.env.PAUSTIK_ORDER_WALLET_REFUNDS="true";
 const direct=await act(weeklyCustomer,{action:"quote",selection:{...single,serviceWallet:true}});
 const buy={action:"pay",id:randomUUID(),selection:direct.selection,revision:direct.revision};
 await assert.rejects(act(weeklyCustomer,{...buy,selection:single}));
 assert.equal((await act(weeklyCustomer,buy)).pay,true);
 assert.equal((await act(weeklyCustomer,buy)).replayed,true);
 await assert.rejects(act(weeklyCustomer,{...buy,id:randomUUID()}));
 const missing=await db.order.findFirstOrThrow({where:{subscriptionId:buy.id}});
 assert.equal(missing.status,"ORDER_PLACED");
 globalThis.fetch=async input=>{
   const url=new URL(String(input));assert.equal(url.origin,"https://api.razorpay.com");
   if(url.pathname==="/v1/orders")return Response.json({id:"order_credit"+suffix,amount:direct.summary.due,currency:"INR"});
   assert.equal(url.pathname,"/v1/payments/pay_credit"+suffix);
   return Response.json({id:"pay_credit"+suffix,order_id:"order_credit"+suffix,status:"captured",captured:true,amount:direct.summary.due,currency:"INR"});
 };
 assert.equal((await week({action:"checkout",subscriptionId:buy.id})).status,200);
 await db.menu.update({where:{id:inventory.id},data:{stockCount:0}});
 for(let i=0;i<2;i++){
   const result=await recordWeeklyReceipt("order_credit"+suffix,"pay_credit"+suffix,db);
   assert.ok(result&&"walletCredited" in result&&result.walletCredited);
 }
 const credits=await db.walletLedgerEntry.findMany({where:{orderId:missing.id,direction:"CREDIT"}});
 assert.equal(credits.length,1);assert.equal(Math.round(Number(credits[0].amount)*100),direct.summary.due);
 assert.equal(await db.orderSourceRefund.count({where:{providerPaymentId:"pay_credit"+suffix}}),0);
 console.log("PASS direct payment, consent binding, duplicate prevention and wallet credit once on lost capacity");
 await db.menu.update({where:{id:inventory.id},data:{stockCount:25}});
 const qr=await act(weeklyCustomer,{action:"quote",selection:{...single,mode:"delivery"}});
 assert.equal(qr.summary.extra,500);
 const reserve={action:"reserve",id:randomUUID(),revision:qr.revision,selection:qr.selection};
 const reserved=await act(weeklyCustomer,reserve);
 assert.equal(reserved.pay,false);
 assert.equal((await act(weeklyCustomer,reserve)).replayed,true);
 assert.equal((await db.order.findUniqueOrThrow({where:{id:reserved.orderIds[0]}})).status,"ORDER_PLACED");
 const later=await act(weeklyCustomer,{action:"quote",selection:single}),laterId=randomUUID();
 await act(weeklyCustomer,{action:"request",id:laterId,revision:later.revision,selection:later.selection});
 assert.equal((await act(weeklyCustomer,{action:"payRequest",id:laterId})).pay,true);
 const pantryDirect=await act(weeklyCustomer,{action:"quote",selection:pantryMix});
 assert.equal((await act(weeklyCustomer,{action:"pay",id:randomUUID(),revision:pantryDirect.revision,selection:pantryDirect.selection})).pay,true);
 console.log("PASS QR reservation, pending request to prepay and direct Pantry checkout");

 const {processWeeklyMealDeadlines}=await import("../lib/weekly-meal-deadlines");
 const requestQuote=await act(weeklyCustomer,{action:"quote",selection:single});
 const requestId=randomUUID();
 await act(weeklyCustomer,{action:"request",id:requestId,selection:requestQuote.selection,revision:requestQuote.revision});
 const at=new Date();
 await db.mealBooking.update({where:{id:requestId},data:{expiresAt:new Date(at.getTime()+3600000)}});
 await processWeeklyMealDeadlines(at);await processWeeklyMealDeadlines(at);
 assert.equal(await db.notification.count({where:{entityId:requestId,title:"Payment deadline approaching"}}),1);
 await db.mealBooking.update({where:{id:requestId},data:{expiresAt:at}});
 await processWeeklyMealDeadlines(at);
 const {listBookings}=await import("../lib/combined-booking");
 assert.ok(!(await listBookings(db,weeklyCustomer)).some(row=>row.id===requestId));
 await assert.rejects(act(weeklyCustomer,{action:"payRequest",id:requestId}));
 console.log("PASS one reminder in the last hour, unpaid request expires and cannot be paid");
 const {PATCH:changeKitchen}=await import("../app/api/mother/orders/[orderId]/route");
 const {expireOverdueOrders}=await import("../lib/overdue-orders");
 for(const reason of ["kitchen","delay"]){
  const q=await act(weeklyCustomer,{action:"quote",selection:{...single,serviceWallet:true}});
  const id=randomUUID();
  const placed=await act(weeklyCustomer,{action:"pay",id,selection:q.selection,revision:q.revision});
  const orderId=placed.orderIds[0],remote=reason+suffix;
  globalThis.fetch=async input=>{
    const url=new URL(String(input));assert.equal(url.origin,"https://api.razorpay.com");
    if(url.pathname==="/v1/orders")return Response.json({id:"order_"+remote,amount:q.summary.due,currency:"INR"});
    assert.equal(url.pathname,"/v1/payments/pay_"+remote);
    return Response.json({id:"pay_"+remote,order_id:"order_"+remote,status:"captured",captured:true,amount:q.summary.due,currency:"INR"});
  };
  assert.equal((await week({action:"checkout",subscriptionId:id})).status,200);
  await recordWeeklyReceipt("order_"+remote,"pay_"+remote,db);
  const paidRow=await db.order.findUniqueOrThrow({where:{id:orderId}});
  assert.equal(paidRow.status,"ORDER_PLACED");assert.equal(paidRow.paymentStatus,"CAPTURED");
  if(reason==="kitchen"){
   Object.assign(globalThis,{__isolatedUser:mother});
   const decline=()=>changeKitchen(new Request("http://localhost/api/mother/orders/"+orderId,{method:"PATCH",headers:{Origin:"http://localhost","Content-Type":"application/json"},body:JSON.stringify({status:"CANCELLED",reason:"INGREDIENTS"})}),{params:Promise.resolve({orderId})});
   assert.equal((await decline()).status,200);assert.ok(!(await decline()).ok);
   Object.assign(globalThis,{__isolatedUser:weeklyCustomer});
  }else{
   await db.order.update({where:{id:orderId},data:{orderNumber:"PS-FIXTURE-"+suffix,scheduledFor:new Date(Date.now()-10800000)}});
   await expireOverdueOrders(weeklyCustomer.id);await expireOverdueOrders(weeklyCustomer.id);
  }
  const rows=await db.walletLedgerEntry.findMany({where:{orderId,direction:"CREDIT"}});
  assert.equal(rows.length,1);assert.equal(Math.round(Number(rows[0].amount)*100),q.summary.due);
  assert.equal(await db.orderSourceRefund.count({where:{providerPaymentId:"pay_"+remote}}),0);
  console.log("PASS captured direct order awaits kitchen and refunds to wallet once: "+reason);
 }

 // Fresh synthetic QR plan: normal parent, daily schedule, per-trip surcharge,
 // no provider checkout, idempotent stock reservation, and prepay deadline exclusion.
 await db.menu.updateMany({where:{id:{in:weeklyMenuIds}},data:{stockCount:25}});
 const qPlan=await act(weeklyCustomer,{action:"quote",selection:{lines:weeklyMenuIds.map(id=>({id,plan:true,quantity:1})),addressId:weeklyAddress.id,wallet:false,mode:"delivery",coupon:""}});
 assert.equal(qPlan.summary.extra,1500);
 const qrInput={action:"reserve",id:randomUUID(),selection:qPlan.selection,revision:qPlan.revision};
 const placedQr=await act(weeklyCustomer,qrInput);
 assert.equal(placedQr.pay,false);
 assert.equal((await act(weeklyCustomer,qrInput)).replayed,true);
 const qrParent=await db.subscription.findUniqueOrThrow({where:{id:qrInput.id},include:{mealPlan:true,orders:{include:{payments:true}}}});
 assert.equal(qrParent.mealPlan.mealCount,3);
 assert.equal(qrParent.orders.length,3);
 assert.equal(new Set(qrParent.orders.map(o=>o.scheduledFor.toISOString())).size,3);
 const {isQrPlan,fulfilmentFilter}=await import("../lib/cod");
 assert(qrParent.orders.every(o=>isQrPlan(o)&&o.weeklyPaymentDueAt===null&&o.paymentStatus==="PENDING"&&o.payments.length===1&&o.payments[0].provider==="cash_on_delivery"));
 assert.equal(await db.order.count({where:{subscriptionId:qrInput.id,...fulfilmentFilter}}),3);
 assert.equal(await db.menu.count({where:{id:{in:weeklyMenuIds},stockCount:24}}),3);
 assert.equal(qrParent.orders.reduce((sum,o)=>sum+Math.round(Number(o.totalAmount)*100),0),qPlan.summary.due);
 await assert.rejects(act(weeklyCustomer,{...qrInput,id:randomUUID()}));
 await assert.rejects(act(weeklyCustomer,{action:"quote",selection:{...qPlan.selection,lines:[...qPlan.selection.lines,{id:ids.product[0],kind:"product",plan:false,quantity:1}]}}));
 console.log("PASS QR plan normal subscription, 3 daily trips, eligibility, amount, duplicate and Pantry exclusion");
 // Terminal history is grouped and scoped to the customer, kitchen and assigned rider.
 const [firstQr,secondQr]=qrParent.orders;
 await db.order.updateMany({where:{subscriptionId:qrInput.id},data:{status:"CANCELLED"}});
 const pastQr=await loadCustomerActivity(weeklyCustomer.id,1,false,"cancelled");
 assert.equal(pastQr[0].filter(o=>o.subscriptionId===qrInput.id).length,3);
 assert.equal((await loadCustomerActivity(customer.id,1,false,"cancelled"))[0].filter(o=>o.subscriptionId===qrInput.id).length,0);
 await db.order.update({where:{id:firstQr.id},data:{status:"DELIVERED",paymentStatus:"CAPTURED"}});
 await db.delivery.create({data:{orderId:firstQr.id,agentId:riderProfile.id,status:"DELIVERED",acceptedAt:new Date(),deliveredAt:new Date()}});
 await db.delivery.create({data:{orderId:secondQr.id,agentId:riderProfile.id,status:"CANCELLED",acceptedAt:new Date()}});
 const {GET:partnerHistory}=await import("../app/api/partner/order-history/route");
 const history=async(u:typeof customer,role:string,status:string)=>{
  Object.assign(globalThis,{__isolatedUser:u});return partnerHistory(new Request("http://localhost/api/partner/order-history?role="+role+"&status="+status));
 };
 const delivered=await history(rider,"DELIVERY_AGENT","DELIVERED");
 assert.equal(delivered.status,200);
 assert((await delivered.json()).rows.some((row:{orderNumber:string})=>row.orderNumber===firstQr.orderNumber));
 const cancelled=await history(rider,"DELIVERY_AGENT","CANCELLED");
 assert((await cancelled.json()).rows.some((row:{orderNumber:string})=>row.orderNumber===secondQr.orderNumber));
 const kitchenHistory=await history(mother,"MOTHER","DELIVERED");
 assert((await kitchenHistory.json()).rows.some((row:{orderNumber:string})=>row.orderNumber===firstQr.orderNumber));
 assert.equal((await history(customer,"DELIVERY_AGENT","DELIVERED")).status,403);
 const otherRider=await create("DELIVERY_AGENT");await issue(otherRider);
 await db.deliveryAgentProfile.create({data:{userId:otherRider.id,vehicleType:"Bicycle",verificationStatus:"APPROVED"}});
 const otherHistory=await history(otherRider,"DELIVERY_AGENT","DELIVERED");
 assert.equal(otherHistory.status,200);assert.equal((await otherHistory.json()).rows.length,0);
 console.log("PASS grouped terminal history and authorized mother/rider history");
}finally{await db.$disconnect();hooks.deregister()}
