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
 if(name==="@/lib/web-push"||name==="./web-push")return {url:"data:text/javascript,export function scheduleEntityPush(){};export async function sendPendingPush(){}",shortCircuit:true};
 return next(name,ctx)
}});
process.env.RAZORPAY_KEY_ID="rzp_test_fixture";process.env.RAZORPAY_KEY_SECRET="fixture-secret-never-real";process.env.RAZORPAY_WEBHOOK_SECRET="fixture-webhook-never-real";process.env.PAUSTIK_WEEKLY_CHECKOUT_TEST_ENABLED="1";
const suffix=randomUUID().replaceAll("-","");
 let providerRequests=0;globalThis.fetch=async (input,init)=>{
 const u=new URL(String(input));assert.equal(u.origin,"https://api.razorpay.com");
 providerRequests++;
 if(u.pathname==="/v1/orders"){const x=JSON.parse(String(init?.body));assert.equal(x.partial_payment,false);if(x.amount===32700)return Response.json({id:"order_weeklyfixture"+suffix,amount:32700,currency:"INR"});assert.equal(x.amount,34800);return Response.json({id:"order_fixture"+suffix,amount:34800,currency:"INR"});}
 if(u.pathname==="/v1/payments/pay_weeklyfixture"+suffix)return Response.json({id:"pay_weeklyfixture"+suffix,order_id:"order_weeklyfixture"+suffix,amount:32700,currency:"INR",status:"captured",captured:true});
 if(u.pathname==="/v1/payments/pay_fixture"+suffix)return Response.json({id:"pay_fixture"+suffix,order_id:"order_fixture"+suffix,amount:34800,currency:"INR",status:"captured",captured:true});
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
 await db.deliveryAgentProfile.create({data:{userId:rider.id,vehicleType:"Bicycle",verificationStatus:"APPROVED",isAvailable:true,serviceCity:loc.city,serviceLatitude:loc.latitude,serviceLongitude:loc.longitude}});
 const day=new Date(new Date(Date.now()+86400000).toISOString().slice(0,10)+"T00:00:00Z");
 const cycle=await db.menuCycle.create({data:{kitchenId:kitchen.id,name:"Fixture",startsOn:day,endsOn:day,status:"PUBLISHED"}});
 const ids={meal:[] as string[],product:[] as string[]};
 for(const kind of ["meal","product"] as const)for(let i=0;i<3;i++){
  const m=await db.meal.create({data:{kitchenId:kitchen.id,name:kind+" "+i,category:"VEGETARIAN",cuisine:"Fixture",price:100,oneTimeOnly:true}});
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
  assert.equal(quote.total,348);
  const confirm={...selection,quoteId:quote.quoteId,scheduledFor:quote.scheduledFor};
  const createOrder=()=>db.$transaction(tx=>groupCheckout(tx,user,confirm),{timeout:12000});
  const [first,replay]=await Promise.all([createOrder(),createOrder()]);
  assert.ok("orderId" in first&&"orderId" in replay);
  if(!("orderId" in first)||!("orderId" in replay))throw Error("No order");
  assert.equal(first.orderId,replay.orderId);
  const order=await db.order.findUniqueOrThrow({where:{id:first.orderId},include:{items:true,payments:true,productRequest:true}});
  orders.push(order.id);assert.equal(order.items.length,3);assert.equal(order.payments.length,1);assert.equal(Number(order.payments[0].amount),348);
  assert.equal(order.paymentStatus,"PENDING");
  assert.equal(await db.notification.count({where:{entityId:order.id,userId:mother.id}}),0);
  const rows=kind==="meal"?await db.menu.findMany({where:{id:{in:ids[kind]}}}):await db.foodProduct.findMany({where:{id:{in:ids[kind]}}});
  assert.ok(rows.every(r=>r.stockCount===4));
  console.log("PASS persisted",kind,"one order with 3 inventory lines, one ₹348 pending payment; simultaneous retry identical");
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
 assert.equal((await checkout.json()).amount,34800);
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
 const weeklyAddress=await db.address.create({data:{...loc,userId:weeklyCustomer.id,recipientName:"Fixture",phone:"9876543210"}});
 const plan=await db.mealPlan.create({data:{name:"Three-day fixture",cadence:"WEEKLY",mealCount:3,price:300}});
 const policy={fullPlanPaymentVersion:1,reservationMinutes:120};
 const subscription=await db.subscription.create({data:{customerId:weeklyCustomer.id,mealPlanId:plan.id,kitchenId:kitchen.id,startsAt:day,policySnapshot:policy}});
 const fixtureMeal=await db.menu.findUniqueOrThrow({where:{id:ids.meal[0]}});
 for(let i=0;i<3;i++)await db.order.create({data:{orderNumber:"TEST-LIFE-"+randomUUID(),customerId:weeklyCustomer.id,motherId:profile.id,kitchenId:kitchen.id,addressId:weeklyAddress.id,subscriptionId:subscription.id,scheduledFor:new Date(day.getTime()+(i+1)*86400000),weeklyPaymentDueAt:new Date(Date.now()+3600000),subtotal:100,totalAmount:109,policySnapshot:policy,items:{create:{mealId:fixtureMeal.mealId,mealName:"Day "+(i+1),quantity:1,unitPrice:100,lineTotal:100}},payments:{create:{provider:"not_configured",amount:109,status:"PENDING"}}}});
 Object.assign(globalThis,{__isolatedUser:{id:weeklyCustomer.id,name:weeklyCustomer.name,email:weeklyCustomer.email,role:"CUSTOMER",status:"ACTIVE"}});
 const [weeklyGroup]=await cart();assert.equal(weeklyGroup.days.length,3);assert.equal(weeklyGroup.amountDue,327);assert.equal(weeklyGroup.payable,true);
 const {POST:weeklyPost}=await import("../app/api/customer/weekly-payment/route");
 const week=(x:object)=>weeklyPost(new Request("http://localhost/api/customer/weekly-payment",{method:"POST",headers:{Origin:"http://localhost","Content-Type":"application/json"},body:JSON.stringify(x)}));
 const w=await week({action:"checkout",subscriptionId:subscription.id});assert.equal(w.status,200);assert.equal((await w.json()).amount,32700);
 const wsig=createHmac("sha256",process.env.RAZORPAY_KEY_SECRET!).update("order_weeklyfixture"+suffix+"|pay_weeklyfixture"+suffix).digest("hex");
 for(let i=0;i<2;i++){const r=await week({action:"confirm",subscriptionId:subscription.id,providerOrderId:"order_weeklyfixture"+suffix,paymentId:"pay_weeklyfixture"+suffix,signature:wsig});assert.equal(r.status,200);assert.equal((await r.json()).paid,true);}
 assert.equal(await db.weeklyPayment.count({where:{subscriptionId:subscription.id}}),1);
 assert.equal(await db.order.count({where:{subscriptionId:subscription.id,paymentStatus:"CAPTURED"}}),3);
 assert.equal(await db.paymentLedgerEntry.count({where:{order:{subscriptionId:subscription.id},category:"CUSTOMER_CHARGE"}}),3);
 assert.equal((await cart()).length,0);assert.equal(providerRequests,6);
 console.log("PASS three-day plan paid through one mocked gateway order and capture, three day allocations, one cart entry removed");
}finally{await db.$disconnect();hooks.deregister()}
