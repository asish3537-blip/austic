import bcrypt from "bcryptjs";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

const connection = process.env.DATABASE_URL;
const password = process.env.PAUSTIK_QA_SEED_PASSWORD;
const hostname = connection ? new URL(connection).hostname : "";
const endpoint = hostname.split(".")[0].replace(/-pooler$/, "");
if (process.env.VERCEL_ENV !== "preview" || process.env.VERCEL_PROJECT_ID !== "prj_rim1WSvdhDbQfQtki84kvQeyalX0"
  || endpoint !== "ep-solitary-dust-bbp0qm5a" || !hostname.endsWith(".neon.tech")
  || !password || process.env.DIRECT_URL || process.env.DATABASE_URL_UNPOOLED) {
  throw new Error("Only the isolated payment QA preview and its schema-only branch can run this fixture.");
}
const result = spawnSync(process.execPath, [
  resolve("node_modules/prisma/build/index.js"), "db", "push",
], { encoding: "utf8" });
if (result.status !== 0) {
  throw new Error("The sandbox schema could not be synchronized. No data-loss flags were used.");
}
const { prisma } = await import("../lib/prisma");
try {
  const email = "payment-qa@paustik.invalid";
  const passwordHash = await bcrypt.hash(password, 12);
  await prisma.$transaction(async tx => {
    if (await tx.user.count({where:{NOT:{email:{endsWith:"@paustik.invalid"}}}}) > 0) {
      throw new Error("The preview database contains accounts outside the synthetic fixture.");
    }
    const customer = await tx.user.upsert({
      where:{email}, update:{passwordHash}, create:{email,passwordHash,name:"Payments QA",role:"CUSTOMER",status:"ACTIVE",emailVerifiedAt:new Date()},
    });
    if (await tx.order.findUnique({where:{orderNumber:"TEST-LIFE-WEEKLY-RETRY-1"}})) return;
    const mother = await tx.motherProfile.findFirst({where:{user:{email:"payment-kitchen@paustik.invalid"}}}) ?? await tx.motherProfile.create({data:{
      cuisine:"QA", user:{create:{email:"payment-kitchen@paustik.invalid",passwordHash,name:"Payments QA Kitchen",role:"MOTHER",status:"ACTIVE"}},
    }});
    const kitchen = await tx.kitchen.findFirst({where:{motherId:mother.id}}) ?? await tx.kitchen.create({data:{
      motherId:mother.id,name:"Test kitchen",addressLine1:"Test only",locality:"Test only",city:"Test only",pinCode:"000000",cuisine:"QA",
    }});
    const address = await tx.address.findFirst({where:{userId:customer.id}}) ?? await tx.address.create({data:{
      userId:customer.id,recipientName:"Payments QA",phone:"0000000000",addressLine1:"Test only",locality:"Test only",city:"Test only",pinCode:"000000",
    }});
    const meals = [{name:"Test breakfast",price:96},{name:"Test lunch",price:103},{name:"Test dinner",price:108}];
    const total = meals.reduce((sum, meal)=>sum+meal.price,0);
    const plan = await tx.mealPlan.create({data:{name:"Cancel a day and pay the remaining balance · Test only",cadence:"WEEKLY",mealCount:meals.length,price:total}});
    const subscription = await tx.subscription.create({data:{customerId:customer.id,mealPlanId:plan.id,kitchenId:kitchen.id,startsAt:new Date()}});
    for (const [index, meal] of meals.entries()) {
      const dish = await tx.meal.create({data:{ ...meal,kitchenId:kitchen.id,category:"VEGETARIAN",cuisine:"QA",isAvailable:false }});
      await tx.order.create({data:{
        orderNumber:"TEST-LIFE-WEEKLY-RETRY-"+(index+1),customerId:customer.id,motherId:mother.id,kitchenId:kitchen.id,addressId:address.id,
        subscriptionId:subscription.id,status:"CONFIRMED",scheduledFor:new Date(Date.now()+(index+1)*86_400_000),
        weeklyPaymentDueAt:new Date(Date.now()+(index+1)*86_400_000-5*3_600_000),
        subtotal:meal.price,totalAmount:meal.price,payments:{create:{amount:meal.price,provider:"razorpay"}},
        items:{create:{mealId:dish.id,mealName:meal.name,quantity:1,unitPrice:meal.price,lineTotal:meal.price}},
      }});
    }
  }, {timeout:20_000});
  console.log("Synthetic payment customer and three-day plan are ready.");
} finally {
  await prisma.$disconnect();
}

