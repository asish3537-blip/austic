import {registerHooks} from "node:module";
import {randomUUID} from "node:crypto";
import assert from "node:assert/strict";
import test from "node:test";

// Run in a standalone Node process against a disposable loopback database only.
test("manual release respects the weekly boundary, dispute and refund holds and concurrent review",async()=>{
 assert.equal(process.env.DATABASE_URL,"postgresql://test@127.0.0.1:5557/paustik_test");
 assert.equal(process.env.PAUSTIK_LOCAL_POSTGRES,"true");
 assert.ok(!process.env.VERCEL && process.env.NODE_ENV!=="production");
 const admin=randomUUID(),prefix=randomUUID();
 const hooks=registerHooks({resolve(name,ctx,next){
  if(name==="server-only")return {url:"data:text/javascript,export default {}",shortCircuit:true};
  if(name==="@/lib/auth"||name.endsWith("/lib/auth.ts"))return {url:'data:text/javascript,export async function getCurrentUser(){return '+JSON.stringify({id:admin,role:"ADMIN",status:"ACTIVE"})+'}',shortCircuit:true};
  return next(name,ctx);
 }});
 const {prisma:db}=await import("../lib/prisma.ts");
 try{
  const {POST}=await import("../app/api/admin/payout-review/route.ts");
  const {weeklyPayoutCutoff}=await import("../lib/weekly-payout-policy.ts");
  const createUser=(role,id=randomUUID())=>db.user.create({data:{id,name:"Fixture",role,email:id+"@example.invalid",passwordHash:"disabled"}});
  await createUser("ADMIN",admin);
  const {id:customerId}=await createUser("CUSTOMER"),{id:userId}=await createUser("MOTHER");
  const {id:motherId}=await db.motherProfile.create({data:{userId,cuisine:"Fixture"}});
  const address={addressLine1:"Fixture",city:"Fixture",locality:"Fixture",pinCode:"000000"};
  const {id:kitchenId}=await db.kitchen.create({data:{...address,motherId,cuisine:"Fixture",name:"Fixture"}});
  const {id:addressId}=await db.address.create({data:{...address,userId:customerId,recipientName:"Test",phone:"0000000000"}});
  for(const mode of ["current","dispute","refund","test","prior"]){
   const deliveredAt=new Date(weeklyPayoutCutoff().getTime()-(mode==="current"?0:1000));
   const {id:orderId}=await db.order.create({data:{orderNumber:"PS-"+prefix+mode,customerId,motherId,kitchenId,addressId,scheduledFor:deliveredAt,subtotal:100,totalAmount:100,status:"DELIVERED",paymentStatus:"CAPTURED",delivery:{create:{status:"DELIVERED",deliveredAt}}}});
   if(mode==="test")await db.payment.create({data:{orderId,amount:100,provider:"razorpay",idempotencyKey:"razorpay:test:order_"+prefix,status:"CAPTURED"}});
   if(mode==="refund"||mode==="dispute")await db.paymentLedgerEntry.create({data:{orderId,amount:mode==="refund"?1:0,category:mode==="refund"?"REFUND":"ADJUSTMENT",reference:mode+":"+prefix}});
   const {id}=await db.earning.create({data:{orderId,userId,beneficiaryRole:"MOTHER",grossAmount:80,netAmount:80,status:"PENDING"}});
   const release=()=>POST(new Request("http://localhost/api/admin/payout-review",{method:"POST",headers:{Origin:"http://localhost"},body:JSON.stringify({id,action:"release-earning",confirmed:true})}));
   const results=await Promise.all([release(),release()]);
   assert.deepEqual(results.map(r=>r.status).sort(),mode==="prior"?[200,409]:[409,409],mode);
   assert.equal((await db.earning.findUniqueOrThrow({where:{id}})).status,mode==="prior"?"AVAILABLE":"PENDING");
   assert.equal(await db.adminActivityLog.count({where:{entityId:id}}),mode==="prior"?1:0);
  }
 }finally{hooks.deregister();await db.$disconnect();}
});
