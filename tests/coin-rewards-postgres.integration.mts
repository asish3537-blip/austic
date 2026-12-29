// Disposable loopback DB only. No external providers are contacted.
import assert from "node:assert/strict";
import {registerHooks} from "node:module";
import {randomUUID} from "node:crypto";
assert.equal(process.env.DATABASE_URL,"postgresql://test@127.0.0.1:5559/paustik_test");
assert.equal(process.env.PAUSTIK_LOCAL_POSTGRES,"true");
assert.ok(!process.env.VERCEL_ENV&&process.env.NODE_ENV!=="production");
process.env.PAUSTIK_COIN_REWARDS_ENABLED="true";
const hooks=registerHooks({resolve(name,ctx,next){
 if(name==="server-only")return {url:"data:text/javascript,export default {}",shortCircuit:true};
 if(name==="@/lib/auth")return {url:"data:text/javascript,export async function getCurrentUser(){return globalThis.__isolatedUser}",shortCircuit:true};
 return next(name,ctx);
}});
const {prisma:db}=await import("../lib/prisma");
const {GET,POST}=await import("../app/api/rewards/route");
const token=randomUUID().replaceAll("-","");
const request=(body:object)=>new Request("http://localhost/api/rewards",{method:"POST",headers:{Origin:"http://localhost","Content-Type":"application/json"},body:JSON.stringify(body)});
try{
 const mk=(role:"CUSTOMER"|"MOTHER"|"DELIVERY_AGENT",identityOwnerId?:string,email?:string)=>db.user.create({data:{role,name:"Fixture",email:email??randomUUID()+"@example.invalid",passwordHash:"disabled",emailVerifiedAt:new Date(),status:"ACTIVE",identityOwnerId}});
 const customer=await mk("CUSTOMER"),mother=await mk("MOTHER",customer.id,customer.email),rider=await mk("DELIVERY_AGENT",customer.id,customer.email),partner=await mk("DELIVERY_AGENT");
 const sign=(u:typeof customer)=>Object.assign(globalThis,{__isolatedUser:u});
 sign(customer);
 const daily=await Promise.all([POST(request({action:"daily"})),POST(request({action:"daily"}))]);
 assert.deepEqual(daily.map(r=>r.status),[200,200]);assert.equal((await Promise.all(daily.map(r=>r.json()))).filter(r=>r.credited).length,1);
 sign(mother);assert.equal((await (await POST(request({action:"daily"}))).json()).credited,false);
 sign(rider);assert.equal((await (await POST(request({action:"daily"}))).json()).credited,false);
 const statement=await (await GET()).json();assert.equal(statement.coins.total,510);assert.equal(statement.coins.streak.filter(x=>x.claimed).length,1);assert.equal(statement.canRedeem,true);
 const input={action:"redeem",requestId:randomUUID()};
 const redeemed=await Promise.all([POST(request(input)),POST(request(input))]);assert.deepEqual(redeemed.map(r=>r.status),[200,200]);
 assert.equal(await db.coinActivity.count({where:{userId:customer.id,kind:"REDEMPTION"}}),1);
 assert.equal(await db.walletLedgerEntry.count({where:{userId:customer.id,reference:"coin-redemption:"+customer.id+":"+input.requestId}}),1);
 sign(customer);let data=await (await GET()).json();assert.equal(data.coins.total,10);assert.equal(data.walletCredit,5);assert.equal(data.canRedeem,false);
 assert.equal((await POST(request({action:"redeem",requestId:randomUUID()}))).status,409);
 sign(partner);const first=await POST(request({action:"daily"}));assert.equal(first.status,200);data=await (await GET()).json();assert.equal(data.coins.total,10);assert.equal(data.hasCustomer,false);assert.equal((await POST(request({action:"redeem",requestId:randomUUID()}))).status,409);
 const profile=await db.motherProfile.create({data:{userId:mother.id,cuisine:"Fixture",verificationStatus:"APPROVED"}});
 const loc={addressLine1:"Fixture",locality:"Fixture",city:"Bhubaneswar",pinCode:"751018",latitude:20.25,longitude:85.83};
 const kitchen=await db.kitchen.create({data:{...loc,motherId:profile.id,cuisine:"Fixture",name:"Fixture kitchen",verificationStatus:"APPROVED"}});
 const address=await db.address.create({data:{...loc,userId:customer.id,recipientName:"Fixture",phone:"9876543210"}});
 const agent=await db.deliveryAgentProfile.create({data:{userId:rider.id,vehicleType:"Bicycle",verificationStatus:"APPROVED",isAvailable:true,serviceCity:loc.city,serviceLatitude:loc.latitude,serviceLongitude:loc.longitude}});
 const capturedAt=new Date();
 const order=await db.order.create({data:{orderNumber:"COIN-"+token,customerId:customer.id,motherId:profile.id,kitchenId:kitchen.id,addressId:address.id,scheduledFor:capturedAt,status:"DELIVERED",paymentStatus:"CAPTURED",subtotal:10,totalAmount:10,payments:{create:{provider:"razorpay",status:"CAPTURED",amount:10,currency:"INR",idempotencyKey:"razorpay:live:order_"+token,providerPaymentId:"pay_"+token,capturedAt}}}});
 await db.delivery.create({data:{orderId:order.id,agentId:agent.id,status:"DELIVERED",deliveredAt:capturedAt}});
 sign(rider);data=await (await GET()).json();assert.equal(data.coins.awards.length,1);assert.equal(data.coins.awards[0].orderNumber,order.orderNumber);assert.ok(data.coins.awards[0].at);assert.equal(data.coins.total,10+data.coins.awards[0].coins);
 sign(customer);assert.equal((await (await GET()).json()).coins.awards.length,1);
 await db.payment.updateMany({where:{orderId:order.id},data:{status:"REFUNDED",refundedAt:new Date()}});
 assert.equal((await (await GET()).json()).coins.awards.length,0);
 console.log("PASS isolated coin rewards: one IST daily claim across linked roles, concurrent redemption once, exact INR credit, insufficient balance and no-customer rejected, verified completed order deduplicated, refund removed");
}finally{await db.$disconnect();hooks.deregister();}
