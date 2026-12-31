// Isolated disposable PostgreSQL only. Every external payment call is mocked.
import assert from "node:assert/strict";
import {registerHooks} from "node:module";
import {randomUUID,createHmac} from "node:crypto";
assert.equal(process.env.DATABASE_URL,"postgresql://test@127.0.0.1:5559/paustik_test");
assert.equal(process.env.PAUSTIK_LOCAL_POSTGRES,"true");
assert.ok(!process.env.VERCEL_ENV&&process.env.NODE_ENV!=="production");
const hooks=registerHooks({resolve(name,ctx,next){
 if(name==="server-only")return {url:"data:text/javascript,export default {}",shortCircuit:true};
 if(name==="@/lib/auth")return {url:"data:text/javascript,export async function getCurrentUser(){return globalThis.__isolatedUser}",shortCircuit:true};
 if(name==="@/lib/web-push"||name==="./web-push")return {url:"data:text/javascript,export function scheduleEntityPush(){};export async function sendPendingPush(){}",shortCircuit:true};
 if(name==="@/lib/courier-offers"||name==="./courier-offers")return {url:"data:text/javascript,export function scheduleCourierOffers(){}",shortCircuit:true};
 return next(name,ctx);
}});
Object.assign(process.env,{RAZORPAY_KEY_ID:"rzp_test_fixture",RAZORPAY_KEY_SECRET:"fixture",RAZORPAY_WEBHOOK_SECRET:"fixture-webhook",AUTH_SECRET:"isolated-fixture"});
const {prisma:db}=await import("../lib/prisma");
const {POST:wallet}=await import("../app/api/customer/order-wallet/route");
const {POST:checkout}=await import("../app/api/customer/razorpay/route");
const {PATCH:delivery}=await import("../app/api/delivery/jobs/[deliveryId]/route");
const {deliveryHandoverCode}=await import("../lib/delivery-handover");
const token=randomUUID().replaceAll("-","");
let providerWrites=0;
globalThis.fetch=async(input,init)=>{
 const u=new URL(String(input));assert.equal(u.origin,"https://api.razorpay.com");
 if(u.pathname==="/v1/orders"){providerWrites++;assert.equal(JSON.parse(String(init?.body)).amount,500);return Response.json({id:"order_"+token,amount:500,currency:"INR"});}
 if(u.pathname==="/v1/payments/pay_"+token)return Response.json({id:"pay_"+token,order_id:"order_"+token,currency:"INR",amount:500,status:"captured",captured:true});
 throw Error("Unexpected provider call");
};
const req=(body:object,method="POST")=>new Request("http://localhost/api/test",{method,headers:{Origin:"http://localhost","Content-Type":"application/json"},body:JSON.stringify(body)});
try{
 const mk=(role:"CUSTOMER"|"MOTHER"|"DELIVERY_AGENT")=>db.user.create({data:{role,name:"Fixture",email:randomUUID()+"@example.invalid",passwordHash:"disabled",emailVerifiedAt:new Date(),status:"ACTIVE"}});
 const [customer,other,mother,rider]=await Promise.all([mk("CUSTOMER"),mk("CUSTOMER"),mk("MOTHER"),mk("DELIVERY_AGENT")]);
 const sign=(u:typeof customer)=>Object.assign(globalThis,{__isolatedUser:u});
 const profile=await db.motherProfile.create({data:{userId:mother.id,cuisine:"Fixture",verificationStatus:"APPROVED"}});
 const loc={addressLine1:"Fixture",locality:"Fixture",city:"Bhubaneswar",pinCode:"751018",latitude:20.25,longitude:85.83};
 const kitchen=await db.kitchen.create({data:{...loc,motherId:profile.id,cuisine:"Fixture",name:"Fixture kitchen",verificationStatus:"APPROVED"}});
 const address=await db.address.create({data:{...loc,userId:customer.id,recipientName:"Fixture",phone:"9876543210"}});
 const agent=await db.deliveryAgentProfile.create({data:{userId:rider.id,vehicleType:"Bicycle",verificationStatus:"APPROVED",isAvailable:true,serviceCity:loc.city,serviceLatitude:loc.latitude,serviceLongitude:loc.longitude}});
 async function order(sub:string,amount:number){
  const o=await db.order.create({data:{orderNumber:"PP-"+token+sub,customerId:customer.id,motherId:profile.id,kitchenId:kitchen.id,addressId:address.id,scheduledFor:new Date(),status:"OUT_FOR_DELIVERY",paymentStatus:"PENDING",subtotal:amount,totalAmount:amount,policySnapshot:{paymentMode:"COD"},payments:{create:{provider:"cash_on_delivery",status:"PENDING",amount,currency:"INR"}}}});
  const d=await db.delivery.create({data:{orderId:o.id,agentId:agent.id,status:"OUT_FOR_DELIVERY",acceptedAt:new Date(),handoverNonce:"fixture"}});
  return {o,d};
 }
 const full=await order("FULL",5),partial=await order("PART",10);
 await db.walletLedgerEntry.create({data:{userId:customer.id,direction:"CREDIT",amount:10,reference:"fixture:"+token,description:"Isolated eligible credit"}});
 sign(other);assert.equal((await wallet(req({orderId:full.o.id,amountPaise:500}))).status,409);
 sign(customer);const exact={orderId:full.o.id,amountPaise:500};
 const results=await Promise.all([wallet(req(exact)),wallet(req(exact))]);assert.deepEqual(results.map(r=>r.status),[200,200]);
 assert.equal(await db.walletLedgerEntry.count({where:{reference:"cod-wallet:"+full.o.id}}),1);
 assert.equal((await db.order.findUniqueOrThrow({where:{id:full.o.id}})).paymentStatus,"CAPTURED");
 assert.equal((await db.payment.findFirstOrThrow({where:{orderId:full.o.id}})).status,"FAILED");
 sign(rider);const handover=()=>delivery(req({status:"DELIVERED",method:"OTP",otp:deliveryHandoverCode(partial.d.id,"fixture")},"PATCH"),{params:Promise.resolve({deliveryId:partial.d.id})});
 assert.equal((await handover()).status,409);
 sign(customer);assert.equal((await wallet(req({orderId:partial.o.id,amountPaise:1000}))).status,409);
 const p=await wallet(req({orderId:partial.o.id,amountPaise:500}));assert.equal(p.status,200);assert.equal((await p.json()).remainingPaise,500);
 assert.equal((await db.order.findUniqueOrThrow({where:{id:partial.o.id}})).paymentStatus,"PENDING");
 const remote=await checkout(req({orderId:partial.o.id,action:"checkout"}));assert.equal(remote.status,200);
 const signature=createHmac("sha256","fixture").update("order_"+token+"|pay_"+token).digest("hex");
 const capture=await checkout(req({orderId:partial.o.id,action:"confirm",paymentId:"pay_"+token,signature}));assert.equal(capture.status,200);assert.equal((await capture.json()).paid,true);
 assert.equal(providerWrites,1);sign(rider);assert.equal((await handover()).status,200);
 assert.equal((await db.order.findUniqueOrThrow({where:{id:partial.o.id}})).status,"DELIVERED");
 // A customer with a prior test-mode gateway capture is correctly held for wallet review.
 const qrCustomer=await mk("CUSTOMER");
 const qr=await order("WQR",5);
 await db.order.update({where:{id:qr.o.id},data:{customerId:qrCustomer.id,addressId:(await db.address.create({data:{...loc,userId:qrCustomer.id,recipientName:"QR Customer",phone:"9000090000"}})).id}});
 await db.walletLedgerEntry.create({data:{userId:qrCustomer.id,direction:"CREDIT",amount:5,reference:"wallet-qr:"+token,description:"Isolated credit"}});
 process.env.PAUSTIK_PAY_QR_ENABLED="true";process.env.PAUSTIK_PAY_QR_KEY="ab".repeat(32);
 const auth={orderId:qr.o.id,amountPaise:500,issueQr:true};
 sign(qrCustomer);assert.equal((await wallet(req(auth))).status,409);
 await db.delivery.update({where:{id:qr.d.id},data:{pickupAt:new Date()}});
 const issued=await wallet(req(auth));assert.equal(issued.status,200,await issued.clone().text());
 const redeem={orderId:qr.o.id,amountPaise:500,token:(await issued.json()).token};
 assert.ok(redeem.token);
 sign(await mk("DELIVERY_AGENT"));assert.notEqual((await wallet(req(redeem))).status,200);
 sign(rider);assert.notEqual((await wallet(req({...redeem,amountPaise:501}))).status,200);
 const scans=await Promise.all([wallet(req(redeem)),wallet(req(redeem))]);
 assert.deepEqual(scans.map(r=>r.status).sort(),[200,409]);
 assert.equal(await db.walletLedgerEntry.count({where:{reference:"cod-wallet:"+qr.o.id}}),1);
 assert.equal((await db.order.findUniqueOrThrow({where:{id:qr.o.id}})).paymentStatus,"CAPTURED");
 assert.equal(providerWrites,1);
 const {POST:cancel}=await import("../app/api/customer/orders/[orderId]/cancel/route");
 const food=await db.order.create({data:{orderNumber:"PS-"+token+"C",customerId:customer.id,motherId:profile.id,kitchenId:kitchen.id,addressId:address.id,scheduledFor:new Date(Date.now()+86400000),status:"CONFIRMED",paymentStatus:"CAPTURED",subtotal:100,totalAmount:100,payments:{create:{provider:"razorpay",status:"CAPTURED",amount:80,currency:"INR",idempotencyKey:"razorpay:test:order_"+token+"credit",providerPaymentId:"pay_"+token+"credit",capturedAt:new Date()}}}});
 await db.walletLedgerEntry.create({data:{userId:customer.id,orderId:food.id,direction:"DEBIT",amount:20,reference:"fixture-use:"+token,description:"Fixture debit"}});
 const cancelCall=(consent:boolean,quote?:string)=>cancel(new Request("http://localhost/api/test?refund=wallet"+(quote?"":"&preview=1"),{method:"POST",headers:{Origin:"http://localhost",...(consent?{"x-paustik-pay-credit":"purchase-only-v1"}:{}),...(quote?{"x-refund-quote":quote,"x-cancellation-reason":"PLANS_CHANGED"}:{})}}),{params:Promise.resolve({orderId:food.id})});
 sign(customer);assert.equal((await cancelCall(true)).status,409);
 process.env.PAUSTIK_PAY_REFUND_CREDIT="true";
 const legacy=await (await cancelCall(false)).json();assert.ok(legacy.refunds[0].gatewayPaise>0);
 const preview=await (await cancelCall(true)).json();assert.equal(preview.refunds[0].gatewayPaise,0);
 assert.equal(preview.refunds[0].walletPaise,10000-preview.refunds[0].feePaise);
 assert.equal((await cancelCall(true,legacy.quote)).status,409);
 assert.equal(await db.walletLedgerEntry.count({where:{reference:"cancel:"+food.id}}),0);
 const outcomes=await Promise.all([cancelCall(true,preview.quote),cancelCall(true,preview.quote)]);
 assert.equal(outcomes.filter(r=>r.ok).length,1);
 assert.equal(await db.walletLedgerEntry.count({where:{reference:"cancel:"+food.id}}),1);
 assert.equal(await db.orderSourceRefund.count({where:{payment:{orderId:food.id}}}),0);
 console.log("PASS wallet cancellation: split tender, opt-in, stale quote rollback, concurrent request, zero provider refunds");
 console.log("PASS wallet QR: pre-pickup denied, wrong rider, wrong amount, two scans one debit");
 console.log("PASS isolated COD wallet: wrong customer denied, exact full/partial wallet, concurrent replay single debit, pending handover blocked, exact remaining gateway capture, verified OTP handover");
}finally{await db.$disconnect();hooks.deregister();}
