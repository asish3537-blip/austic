import {kitchenOrderLimit} from "@/lib/mother-work-queue";
import {requestedTrips,tomorrowWindow,upcomingDemand,PLANNING_DAYS} from "@/lib/tomorrow-demand";
import {checkMealName,lockMenu,DuplicateName} from "@/lib/unique-menu-names";
import { MAX_COOKING_LEAD_MINUTES } from "@/lib/weekly-meal-schedule";
import {menuPrice} from "@/lib/menu-price";
import {reservationExpired} from "@/lib/meal-dispatch-day";
import {isFulfillableCod} from "@/lib/cod";
import {indiaDate,slotAllowed} from "@/lib/service-windows";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { rejectCrossOrigin, serviceUnavailable } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { isNonVegetarianMeal, kitchenStartingPrice } from "@/lib/marketplace-rules";

export const runtime = "nodejs";

const mealSchema = z.object({
  name: z.string().trim().min(3).max(90),
  description: z.string().trim().max(800).optional().default(""),
  oneTimeOnly: z.boolean().default(false),
  tier: z.enum(["BASE", "EGG", "CHEESE", "CHICKEN", "DESI_CHICKEN", "MUTTON", "MUSHROOM", "SEAFOOD"]),
  mealPeriod:z.enum(["BREAKFAST","LUNCH","DINNER"]).default("LUNCH"),
  components: z.array(z.string().trim().min(1).max(70)).max(3).default([]),
  price: z.number().finite().min(1).max(1000000),
  servings: z.number().int().min(1).max(200),
  serviceDate: z.iso.date(),
  deliveryTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  ingredients: z.string().max(500).optional().default(""),
  allergens: z.string().max(300).optional().default(""),
}).superRefine((meal, context) => {
  if(!slotAllowed(meal.mealPeriod,meal.deliveryTime))context.addIssue({code:"custom",message:"Use breakfast 06:00–10:59, lunch 11:00–16:59 or dinner 17:00–21:00 IST."});
  const minimum = kitchenStartingPrice(meal.mealPeriod,meal.tier);
  if (!meal.oneTimeOnly && meal.price < minimum) context.addIssue({ code: "custom", message: "This meal starts at ₹" + minimum + "." });
});

function mondayFor(date: Date) {
  const monday = new Date(date);
  const day = (monday.getUTCDay() + 6) % 7;
  monday.setUTCDate(monday.getUTCDate() - day);
  return monday;
}

export async function GET(request:Request) {
  const headers={"Cache-Control":"private, no-store"};
  const orderLimit=kitchenOrderLimit(new URL(request.url).searchParams.get("orderLimit"));
  const user = await getCurrentUser();
  if (!user || user.role !== "MOTHER" || user.status !== "ACTIVE") {
    return NextResponse.json({ error: "An active mother account is required." }, { status: 403,headers });
  }
  try {
    const mother = await prisma.motherProfile.findUnique({ where: { userId: user.id }, include: { kitchen: true } });
    if (!mother?.kitchen) return NextResponse.json({ error: "Finish your kitchen application before managing a menu." }, { status: 409,headers });
    const today = new Date();
    const start = new Date(indiaDate(today)+"T00:00:00.000Z");
    const end = new Date(start);
    end.setUTCDate(end.getUTCDate() + 14);
    const [menus, orders, earnings, fssaiEvidence, planningRows,requests] = await Promise.all([
      prisma.menu.findMany({
        where: { kitchenId: mother.kitchen.id, serviceDate: { gte: start, lt: end } },
        orderBy: [{ serviceDate: "asc" }, { meal: { name: "asc" } }],
        include: { meal: true, cycle: { select: { status: true } } },
      }),
      prisma.order.findMany({
        where: { motherId: mother.id, status: { notIn: ["DELIVERED", "CANCELLED", "FAILED"] } },
        orderBy: [{scheduledFor:"asc"},{id:"asc"}],
        take: orderLimit+1,
        include: { address:{select:{locality:true,city:true}},customer: { select: { name: true } }, items: { select: { mealName: true, quantity: true } }, delivery: { select: { status: true, trackingReference: true, agentId:true, acceptedAt:true, kitchenOfferAgentId:true,kitchenOfferExpiresAt:true } } },
      }),
      prisma.earning.aggregate({ where: { motherId: mother.id, beneficiaryRole: "MOTHER" }, _sum: { netAmount: true } }),
      prisma.kitchenEvidence.findFirst({where:{kitchenId:mother.kitchen.id,kind:"FSSAI"},orderBy:{createdAt:"desc"},select:{reviewStatus:true}}),
      prisma.order.findMany({
        where:{motherId:mother.id,kitchenId:mother.kitchen.id,scheduledFor:tomorrowWindow(today,PLANNING_DAYS),
          productRequest:null,bulkDeliveryRequest:null,
          status:{in:["ORDER_PLACED","CONFIRMED","ASSIGNED_TO_MOTHER","DELIVERY_ASSIGNED","PREPARING","READY_FOR_PICKUP"]},
          paymentStatus:{in:["PENDING","AUTHORIZED","CAPTURED"]}},
        select:{orderedAt:true,orderNumber:true,subscriptionId:true,weeklyPaymentDueAt:true,scheduledFor:true,paymentStatus:true,policySnapshot:true,items:{select:{mealName:true,quantity:true}}}
      }),
      prisma.mealBooking.findMany({where:{owners:{has:user.id},status:{in:["REQUESTED","ACCEPTED"]},expiresAt:{gt:today}},select:{summary:true}}),
    ]);
    const demand=upcomingDemand([...planningRows.filter(row=>row.paymentStatus==="CAPTURED"||isFulfillableCod(row)||!reservationExpired(row,today)),...requestedTrips(requests,user.id,today,PLANNING_DAYS)],today);
    return NextResponse.json({
      hasMoreOrders:orders.length>orderLimit,
      tomorrowDemand:demand[0], upcomingDemand:demand,
      kitchen: { ownFleet:mother.kitchen.ownFleet, deliveryFeePaise:mother.kitchen.deliveryFeePaise,deliveryPerKmPaise:mother.kitchen.deliveryPerKmPaise,id:mother.kitchen.id, name: mother.kitchen.name, approved: mother.kitchen.verificationStatus === "APPROVED", acceptingOrders: mother.kitchen.isAcceptingOrders, hasLocation: mother.kitchen.latitude !== null && mother.kitchen.longitude !== null, marketplaceRadiusKm: 25, weeklyCookingLeadMinutes: mother.kitchen.weeklyCookingLeadMinutes, hasFssai:Boolean(mother.fssaiNumber), fssaiReview:fssaiEvidence?.reviewStatus??null },
      menus: menus.map((menu) => ({
        id: menu.id, mealId: menu.mealId, name: menu.meal.name, description: menu.meal.description,
        ingredients:menu.meal.ingredients,allergens:menu.meal.allergens,category: menu.meal.category, deliveryIncluded:menu.meal.kitchenNet!=null, price: Number(menu.meal.kitchenNet??menu.meal.price), serviceDate: menu.serviceDate.toISOString().slice(0, 10),
        oneTimeOnly:menu.meal.oneTimeOnly, mealPeriod:menu.mealPeriod, tier: menu.meal.tier, components: menu.meal.components, deliveryTime: menu.deliveryTime,
        servings: menu.stockCount, releasedSingleServings:menu.releasedSingleServings, isAvailable: menu.isAvailable, isPublished: menu.cycle.status === "PUBLISHED",
      })),
      orders: orders.slice(0,orderLimit).map((order) => ({
        cod:order.paymentStatus==="PENDING"&&isFulfillableCod(order), reservationExpired:order.paymentStatus!=="CAPTURED"&&!isFulfillableCod(order)&&reservationExpired(order,today), paymentStatus:order.paymentStatus, weeklyPaymentDueAt:order.weeklyPaymentDueAt?.toISOString() ?? null,id: order.id, orderNumber: order.orderNumber, status: order.status, customer: order.customer.name,
        quantity: order.items.reduce((sum,item)=>sum+item.quantity,0), items: order.items.map((item) => item.quantity + " × " + item.mealName), total: Number(order.totalAmount),
        deliveryArea:order.address.locality+", "+order.address.city,scheduledFor: order.scheduledFor.toISOString(), deliveryStatus: order.delivery?.status ?? null,
        ownFleet:order.ownFleet,deliveryOfferUntil:order.delivery?.kitchenOfferAgentId&&order.delivery.kitchenOfferExpiresAt&&order.delivery.kitchenOfferExpiresAt>today?order.delivery.kitchenOfferExpiresAt.toISOString():null,
        canRequestDelivery:order.status==="READY_FOR_PICKUP"&&order.delivery?.status==="ASSIGNED"&&!order.delivery.acceptedAt&&!order.delivery.agentId&&(!order.delivery.kitchenOfferAgentId||!order.delivery.kitchenOfferExpiresAt||order.delivery.kitchenOfferExpiresAt<=today),
      })),
      earningsRecorded: Number(earnings._sum.netAmount ?? 0),
      currency: "INR",
    },{headers});
  } catch (error) {
    console.error("Paustik mother workspace could not load.", error instanceof Error ? error.name : "unknown error");
    const response=serviceUnavailable();response.headers.set("Cache-Control",headers["Cache-Control"]);return response;
  }
}

export async function POST(request: Request) {
  const originError = rejectCrossOrigin(request);
  if (originError) return originError;
  const user = await getCurrentUser();
  if (!user || user.role !== "MOTHER" || user.status !== "ACTIVE") {
    return NextResponse.json({ error: "An active mother account is required." }, { status: 403 });
  }
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Enter the meal details." }, { status: 400 }); }
  const parsed = mealSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || "Check the meal details." }, { status: 400 });
  try {
    const mother = await prisma.motherProfile.findUnique({ where: { userId: user.id }, include: { kitchen: true } });
    if (!mother?.kitchen) return NextResponse.json({ error: "Finish your kitchen application first." }, { status: 409 });
    const serviceDate = new Date(parsed.data.serviceDate + "T00:00:00.000Z");
    const now = new Date();
    const today = new Date(indiaDate(now)+"T00:00:00.000Z");
    if (serviceDate < today) return NextResponse.json({ error: "Choose today or a future date for this menu item." }, { status: 400 });
    const weekStart = mondayFor(serviceDate);
    const weekEnd = new Date(weekStart);
    weekEnd.setUTCDate(weekEnd.getUTCDate() + 6);
    const publish = mother.kitchen.verificationStatus === "APPROVED" && mother.kitchen.isAcceptingOrders && mother.kitchen.latitude !== null && mother.kitchen.longitude !== null;
    const kitchen=mother.kitchen;
    const menu=await prisma.$transaction(async tx=>{
      await lockMenu(tx,kitchen.id);
      await checkMealName(tx,kitchen.id,parsed.data.name,[{serviceDate,mealPeriod:parsed.data.mealPeriod}]);
      const cycle = await tx.menuCycle.upsert({
        where: { kitchenId_startsOn_endsOn: { kitchenId: kitchen.id, startsOn: weekStart, endsOn: weekEnd } },
        create: {
          kitchenId: kitchen.id,
          name: "Week of " + weekStart.toISOString().slice(0, 10),
          startsOn: weekStart,
          endsOn: weekEnd,
          status: publish ? "PUBLISHED" : "DRAFT",
          publishedAt: publish ? new Date() : null,
        },
        update: publish ? { status: "PUBLISHED", publishedAt: new Date() } : {},
      });
      const meal = await tx.meal.create({
        data: {
          kitchenId: kitchen.id,
          name: parsed.data.name,
          description: parsed.data.description || null,
          category: isNonVegetarianMeal(parsed.data.tier) ? "NON_VEGETARIAN" : "VEGETARIAN",
          tier: parsed.data.tier,
          oneTimeOnly: parsed.data.oneTimeOnly,
          components: parsed.data.components,
          cuisine: kitchen.cuisine,
          price: menuPrice(parsed.data.price),kitchenNet:parsed.data.price,
          ingredients: parsed.data.ingredients.split(",").map((item) => item.trim()).filter(Boolean),
          allergens: parsed.data.allergens.split(",").map((item) => item.trim()).filter(Boolean),
          isAvailable: publish,
        },
      });
      const menu = await tx.menu.create({
        data: {
          kitchenId: kitchen.id,
          cycleId: cycle.id,
          mealId: meal.id,
          serviceDate,
          mealPeriod: parsed.data.mealPeriod,
          deliveryTime: parsed.data.deliveryTime,
          stockCount: parsed.data.servings,
          isAvailable: publish,
        },
      });
      return menu;
    });
    return NextResponse.json({ created: true, menuId: menu.id, published: publish, message: publish ? "Meal added to your live menu." : "Meal saved as a draft." }, { status: 201 });
  } catch (error) {
    if(error instanceof DuplicateName)return NextResponse.json({error:error.message},{status:409});
    console.error("Paustik mother menu save failed.", error instanceof Error ? error.name : "unknown error");
    return serviceUnavailable();
  }
}

export async function PATCH(request: Request) {
  const blocked = rejectCrossOrigin(request);
  if (blocked) return blocked;
  const user = await getCurrentUser();
  if (!user || user.role !== "MOTHER" || user.status !== "ACTIVE") {
    return NextResponse.json({ error: "An active kitchen account is required." }, { status: 403 });
  }
  const parsed = z.object({ weeklyCookingLeadMinutes: z.number().int().min(0).max(MAX_COOKING_LEAD_MINUTES) })
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Choose a cooking lead time between 0 and 360 minutes." }, { status: 400 });
  try {
    const result = await prisma.kitchen.updateMany({
      where: { mother: { userId: user.id } },
      data: { weeklyCookingLeadMinutes: parsed.data.weeklyCookingLeadMinutes },
    });
    if (!result.count) return NextResponse.json({ error: "Kitchen not found." }, { status: 404 });
    return NextResponse.json({ weeklyCookingLeadMinutes: parsed.data.weeklyCookingLeadMinutes });
  } catch {
    return serviceUnavailable();
  }
}
