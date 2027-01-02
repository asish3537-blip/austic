// Synthetic QA records only. Called by the guarded branch-specific preview build.
import bcrypt from "bcryptjs";
import { assertReleaseQa } from "./release-qa-guard.mjs";
import { serviceDay } from "../lib/meal-dispatch-day";
import type { Prisma } from "../app/generated/prisma/client";
assertReleaseQa();
const {prisma:db}=await import("../lib/prisma");
const today=new Date(serviceDay().gte.getTime()+330*60000);
const day=(n:number)=>new Date(today.getTime()+n*86400000);
const slot=(n:number)=>new Date(day(n).getTime()+7*3600000);
const location={addressLine1:"Synthetic QA location",locality:"QA test area",city:"Bhubaneswar",pinCode:"751018",latitude:20.25,longitude:85.83};
const now=new Date();
try {
  const marker=await db.user.findUnique({where:{username:"qa-release-customer"}});
  if(marker) {
    if(marker.email!=="qa-release-customer@paustik.invalid")throw Error("Unexpected QA marker.");
    console.log("Release QA dataset already exists; preserving all test records.");
  } else {
    if(await db.user.count())throw Error("Release QA seed requires a clean isolated database.");
    const [customerHash,adminHash]=await Promise.all([bcrypt.hash(process.env.PAUSTIK_QA_SEED_PASSWORD!,12),bcrypt.hash(process.env.PAUSTIK_QA_ADMIN_PASSWORD!,12)]);
    await db.$transaction(async tx=>{
      const customer=await tx.user.create({data:{username:"qa-release-customer",email:"qa-release-customer@paustik.invalid",name:"Paustik QA Customer",role:"CUSTOMER",status:"ACTIVE",emailVerifiedAt:now,passwordHash:customerHash,customerProfile:{create:{notificationOptIn:false}}}});
      const mother=await tx.user.create({data:{name:"Paustik QA Mother",email:customer.email,identityOwnerId:customer.id,role:"MOTHER",status:"ACTIVE",emailVerifiedAt:now,passwordHash:customerHash}});
      const rider=await tx.user.create({data:{name:"Paustik QA Delivery",email:customer.email,identityOwnerId:customer.id,role:"DELIVERY_AGENT",status:"ACTIVE",emailVerifiedAt:now,passwordHash:customerHash}});
      await tx.user.create({data:{name:"Paustik QA Admin",email:"qa-release-admin@paustik.invalid",username:"qa-release-admin",role:"ADMIN",status:"ACTIVE",emailVerifiedAt:now,passwordHash:adminHash}});
      const profile=await tx.motherProfile.create({data:{userId:mother.id,cuisine:"Odia",verificationStatus:"APPROVED",approvedAt:now}});
      const kitchen=await tx.kitchen.create({data:{...location,motherId:profile.id,cuisine:"Odia",name:"QA Mother Kitchen (Synthetic)",verificationStatus:"APPROVED",isAcceptingOrders:true,capacityPerDay:30,deliveryFeePaise:2900}});
      const address=await tx.address.create({data:{...location,userId:customer.id,recipientName:"Synthetic customer",phone:"0000000000",isDefault:true}});
      const courier=await tx.deliveryAgentProfile.create({data:{userId:rider.id,vehicleType:"Bicycle",verificationStatus:"APPROVED",isAvailable:true,serviceCity:location.city,serviceLatitude:location.latitude,serviceLongitude:location.longitude,approvedAt:now}});
      const daily=await tx.meal.create({data:{kitchenId:kitchen.id,name:"QA Dalma and Rice",category:"VEGETARIAN",cuisine:"Odia",price:110,oneTimeOnly:true}});
      const sold=await tx.meal.create({data:{kitchenId:kitchen.id,name:"QA Chicken (sold out)",category:"NON_VEGETARIAN",cuisine:"Odia",price:150,oneTimeOnly:true}});
      const tomorrow=await tx.meal.create({data:{kitchenId:kitchen.id,name:"QA Tomorrow only",category:"VEGETARIAN",cuisine:"Odia",price:100,oneTimeOnly:true}});
      const regular=await tx.meal.create({data:{kitchenId:kitchen.id,name:"QA Weekly thali",category:"VEGETARIAN",cuisine:"Odia",price:120}});
      const cycle=await tx.menuCycle.create({data:{kitchenId:kitchen.id,name:"Synthetic QA menu",startsOn:today,endsOn:day(7),status:"PUBLISHED",publishedAt:now}});
      for(const [mealId,offset,stockCount] of [[daily.id,0,10],[sold.id,0,0],[tomorrow.id,1,10]] as const)await tx.menu.create({data:{cycleId:cycle.id,kitchenId:kitchen.id,mealId,serviceDate:day(offset),mealPeriod:"LUNCH",deliveryTime:"12:30",stockCount}});
      for(let i=0;i<7;i++)await tx.menu.create({data:{cycleId:cycle.id,kitchenId:kitchen.id,mealId:regular.id,serviceDate:day(i),mealPeriod:"LUNCH",deliveryTime:"12:30",stockCount:10}});
      const plan=await tx.mealPlan.create({data:{name:"QA three-day meal plan",cadence:"WEEKLY",mealCount:3,price:382.50}});
      const sub=await tx.subscription.create({data:{customerId:customer.id,kitchenId:kitchen.id,mealPlanId:plan.id,startsAt:slot(1),endsAt:slot(3),status:"ACTIVE",preferences:{renewal:"MANUAL"}}});
      const common={customerId:customer.id,motherId:profile.id,kitchenId:kitchen.id,addressId:address.id,subtotal:120,deliveryFee:7.5,totalAmount:127.5,notes:"Synthetic QA fixture; no actual payment or fulfilment."};
      async function createOrder(number:string,scheduledFor:Date,status:Prisma.OrderCreateInput["status"],paymentStatus:Prisma.OrderCreateInput["paymentStatus"],subscriptionId?:string){
        return tx.order.create({data:{...common,orderNumber:"PS-QA-"+number,scheduledFor,status,paymentStatus,subscriptionId,items:{create:{mealId:regular.id,mealName:regular.name,quantity:1,unitPrice:120,lineTotal:120}},payments:{create:{provider:"qa_fixture",status:paymentStatus,amount:127.5,...(paymentStatus==="CAPTURED"?{capturedAt:now}:{})}}}});
      }
      for(let i=1;i<=3;i++)await createOrder("PLAN-"+i,slot(i),"CONFIRMED","CAPTURED",sub.id);
      await createOrder("PENDING",slot(1),"ORDER_PLACED","PENDING");
      const ready=await createOrder("ACTIVE",slot(0),"DELIVERY_ASSIGNED","CAPTURED");
      const delivered=await createOrder("DELIVERED",slot(-1),"DELIVERED","CAPTURED");
      await createOrder("CANCELLED",slot(-1),"CANCELLED","FAILED");
      await tx.delivery.create({data:{orderId:ready.id,agentId:courier.id,status:"ACCEPTED",assignedAt:now,acceptedAt:now}});
      await tx.delivery.create({data:{orderId:delivered.id,agentId:courier.id,status:"DELIVERED",assignedAt:slot(-1),deliveredAt:slot(-1)}});
      await tx.notification.create({data:{userId:customer.id,title:"Meal plan confirmed",body:"Synthetic QA plan: three scheduled meals. No real payment.",kind:"ORDER",entityId:sub.id,emailPending:false}});
    },{timeout:60000});
    console.log("Created isolated customer, mother, delivery and admin QA roles and synthetic fixtures.");
  }
} finally {await db.$disconnect();}
