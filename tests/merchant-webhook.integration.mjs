import {registerHooks} from "node:module";
import {randomUUID} from "node:crypto";
import assert from "node:assert/strict";
import test from "node:test";

// Run in a standalone Node process against a disposable loopback database only.
test("signed weekly merchant endpoint reconciles single captures and known refunds without sending funds",async()=>{
 assert.equal(process.env.DATABASE_URL,"postgresql://test@127.0.0.1:5557/paustik_test");
 assert.equal(process.env.PAUSTIK_LOCAL_POSTGRES,"true");
 assert.ok(!process.env.VERCEL && process.env.NODE_ENV!=="production");
 const prefix=randomUUID();
 const hooks=registerHooks({resolve(name,ctx,next){
  if(name==="server-only")return {url:"data:text/javascript,export default {}",shortCircuit:true};
  if(name==="next/server"&&ctx.parentURL?.includes("web-push.ts"))return {url:"data:text/javascript,export function after(){}",shortCircuit:true};
  return next(name,ctx);
 }});
 const {prisma:db}=await import("../lib/prisma.ts");
 try{
  const createUser=(role,id=randomUUID())=>db.user.create({data:{id,name:"Fixture",role,email:id+"@example.invalid",passwordHash:"disabled"}});
  const {id:customerId}=await createUser("CUSTOMER"),{id:userId}=await createUser("MOTHER");
  const {id:motherId}=await db.motherProfile.create({data:{userId,cuisine:"Fixture"}});
  const address={addressLine1:"Fixture",city:"Fixture",locality:"Fixture",pinCode:"000000"};
  const {id:kitchenId}=await db.kitchen.create({data:{...address,motherId,cuisine:"Fixture",name:"Fixture"}});
  const {id:addressId}=await db.address.create({data:{...address,userId:customerId,recipientName:"Test",phone:"0000000000"}});
  const {createHmac}=await import("node:crypto");
  Object.assign(process.env,{RAZORPAY_KEY_ID:"rzp_test_fixture",RAZORPAY_KEY_SECRET:"fixture",RAZORPAY_WEBHOOK_SECRET:"general",RAZORPAY_WEEKLY_WEBHOOK_SECRET:"weekly"});
  const {POST}=await import("../app/api/payments/razorpay/webhook/route.ts");
  const suffix=prefix.replaceAll("-",""),providerOrder="order_"+suffix,providerPaymentId="pay_"+suffix,providerRefundId="rfnd_"+suffix;
  const providerOrderRef="razorpay:test:"+providerOrder;
  const {id:orderId}=await db.order.create({data:{orderNumber:"PS-"+prefix,customerId,motherId,kitchenId,addressId,scheduledFor:new Date(Date.now()+86400000),subtotal:100,totalAmount:100,status:"ORDER_PLACED",paymentStatus:"PENDING"}});
  const {id:paymentId}=await db.payment.create({data:{orderId,amount:100,provider:"razorpay",idempotencyKey:providerOrderRef,status:"PENDING"}});
  let writes=0,reads=0,wrong=true,refundStatus="pending";
  const original=globalThis.fetch;
  try{
   globalThis.fetch=async(url,options)=>{
    if(options.method!=="GET"){writes++;throw Error("unexpected write");}
    reads++;
    if(url.endsWith("/refunds/"+providerRefundId))return Response.json({id:wrong?"rfnd_wrong":providerRefundId,payment_id:providerPaymentId,amount:9500,currency:"INR",receipt:paymentId,status:refundStatus});
    assert.ok(url.endsWith("/payments/"+providerPaymentId));
    return Response.json({id:providerPaymentId,order_id:providerOrder,captured:true,amount:wrong?1:10000,currency:"INR",status:"captured"});
   };
   const send=(event,secret="weekly",ref=providerRefundId)=>{
    const body=JSON.stringify({event,payload:{payment:{entity:{id:providerPaymentId,order_id:providerOrder}},refund:{entity:{id:ref,payment_id:providerPaymentId}}}});
    return POST(new Request("http://localhost/api/payments/razorpay/webhook?flow=weekly",{method:"POST",body,headers:{"x-razorpay-signature":createHmac("sha256",secret).update(body).digest("hex")}}));
   };
   const unmatched=async(secret)=>{
    const body=JSON.stringify({event:"payment.captured",payload:{payment:{entity:{id:providerPaymentId,order_id:"order_unknown"+suffix,amount:1000,currency:"INR",notes:{qa:"paustik-pr172"}}}}});
    return POST(new Request("http://localhost/api/payments/razorpay/webhook",{method:"POST",body,headers:{"x-razorpay-signature":createHmac("sha256",secret).update(body).digest("hex")}}));
   };
   assert.equal((await unmatched("wrong")).status,401);
   assert.equal((await unmatched("general")).status,503);
   assert.equal(await db.paymentLedgerEntry.count({where:{orderId}}),0);
   const capture=()=>send("payment.captured");
   assert.equal((await send("payment.captured","general")).status,401);
   assert.equal((await send("payment.authorized")).status,200);
   assert.equal(reads,0);
   assert.equal((await capture()).status,503);
   wrong=false;
   assert.deepEqual((await Promise.all([capture(),capture()])).map(r=>r.status),[200,200]);
   assert.equal(await db.paymentLedgerEntry.count({where:{orderId,category:"CUSTOMER_CHARGE"}}),1);
   await db.order.update({where:{id:orderId},data:{status:"CANCELLED"}});
   await db.orderSourceRefund.create({data:{paymentId,providerOrderRef,providerPaymentId,providerRefundId,capturedPaise:10000,amountPaise:9500}});
   const refund=()=>send("refund.processed");
   assert.equal((await send("refund.processed","weekly","rfnd_unknown")).status,200);
   wrong=true;assert.equal((await refund()).status,503);
   wrong=false;assert.equal((await refund()).status,200);
   assert.equal(await db.paymentLedgerEntry.count({where:{orderId,category:"REFUND"}}),0);
   refundStatus="processed";
   assert.deepEqual((await Promise.all([refund(),refund()])).map(r=>r.status),[200,200]);
   assert.equal(await db.paymentLedgerEntry.count({where:{orderId,category:"REFUND",amount:95}}),1);
   assert.equal(writes,0);
  }finally{globalThis.fetch=original;}
 }finally{hooks.deregister();await db.$disconnect();}
});
