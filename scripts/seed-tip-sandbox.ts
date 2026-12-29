/** Creates fictional login accounts and a delivered meal for actual test-mode gateway QA.
 * No real accounts, messages, charges, or transfers. Admin enrolls normal authenticator.
 */
import {config} from "dotenv";
import {randomBytes,randomUUID} from "node:crypto";
import bcrypt from "bcryptjs";
config({path:".env.local",quiet:true});config({quiet:true});
const url=new URL(process.env.DATABASE_URL??"");
if(process.env.VERCEL||process.env.VERCEL_ENV||process.env.NODE_ENV==="production"||
 process.env.PAUSTIK_LOCAL_POSTGRES!=="true"||process.env.RIDER_TIPS_TEST_ENABLED!=="true"||
 !["localhost","127.0.0.1","[::1]"].includes(url.hostname)||!url.pathname.endsWith("_test")||
 !/^rzp_test_[A-Za-z0-9]+$/.test(process.env.RAZORPAY_KEY_ID??"")||!process.env.RAZORPAY_KEY_SECRET||
 !process.env.AUTH_SECRET||process.env.DIRECT_URL||process.env.DATABASE_URL_UNPOOLED)
 throw Error("Use only a disposable local _test database, test mode key, no alternate DB URLs.");
const {prisma:db}=await import("../lib/prisma");
const suffix=randomUUID().slice(0,8);
const password=randomBytes(18).toString("base64url")+"A9!";
const passwordHash=await bcrypt.hash(password,12);
try{
 const result=await db.$transaction(async tx=>{
  const create=(role:"CUSTOMER"|"MOTHER"|"DELIVERY_AGENT"|"ADMIN",name:string)=>{
   const username="tip-"+name+"-"+suffix;
   return tx.user.create({data:{role,name:"Test "+name,username,email:username+"@example.invalid",passwordHash,emailVerifiedAt:new Date(),status:"ACTIVE"}});
  };
  const customer=await create("CUSTOMER","customer"),mother=await create("MOTHER","kitchen"),rider=await create("DELIVERY_AGENT","rider"),admin=await create("ADMIN","admin");
  const profile=await tx.motherProfile.create({data:{userId:mother.id,cuisine:"Fictional test",verificationStatus:"APPROVED"}});
  const location={addressLine1:"Sandbox fixture",locality:"Sandbox",city:"Bhubaneswar",pinCode:"751018",latitude:20.25,longitude:85.83};
  const kitchen=await tx.kitchen.create({data:{...location,motherId:profile.id,cuisine:"Fictional test",name:"Sandbox kitchen "+suffix,verificationStatus:"APPROVED",isAcceptingOrders:true}});
  const address=await tx.address.create({data:{...location,userId:customer.id,recipientName:"Sandbox fixture",phone:"0000000000"}});
  const agent=await tx.deliveryAgentProfile.create({data:{userId:rider.id,vehicleType:"Bicycle",verificationStatus:"APPROVED",isAvailable:true,serviceCity:location.city,serviceLatitude:location.latitude,serviceLongitude:location.longitude}});
  const delivered=new Date(Date.now()-86400000*14);
  const order=await tx.order.create({data:{orderNumber:"TEST-TIP-"+suffix,customerId:customer.id,motherId:profile.id,kitchenId:kitchen.id,addressId:address.id,scheduledFor:delivered,status:"DELIVERED",paymentStatus:"CAPTURED",subtotal:100,totalAmount:100}});
  await tx.delivery.create({data:{orderId:order.id,agentId:agent.id,status:"DELIVERED",deliveredAt:delivered}});
  return {customer:customer.username,kitchen:mother.username,rider:rider.username,admin:admin.username,orderNumber:order.orderNumber};
 });
 console.log("LOCAL FICTIONAL ACCOUNTS ONLY. Do not share this terminal output or password.");
 console.log(result);
 console.log("Generated local fixture password: "+password);
 console.log("Sign in normally, use /tip-sandbox. Admin must enroll the ordinary authenticator. No test order represents a real payment.");
}finally{await db.$disconnect();}
