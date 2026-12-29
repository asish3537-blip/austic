import {savedAddressOrder} from "@/lib/saved-address-identity";
import {fullPlanDeadline} from "@/lib/full-plan-payment";
import {weeklyCheckoutAvailable,weeklyCheckoutMode} from "@/lib/weekly-payment";
import {MAX_BATCH_MEALS} from "@/lib/dispatch-rules";
import {orderCommissionPolicy} from "@/lib/order-commission";
import {allocateCredit} from "@/lib/checkout-allocation";
import {sameDay} from "@/lib/meal-dispatch-day";
import {receiptNotice} from "@/lib/meal-email-policy";
import {planConfirmation} from "@/lib/plan-confirmation";
import {configuredKitchenFee,kitchenFeeInput,promotionalKitchenSnapshot} from "@/lib/kitchen-delivery-policy";
import {foodOnlyPrice} from "@/lib/menu-price";
import {sameWorkspaceIdentity} from "@/lib/role-workspace-policy";
import { weeklyMealSchedule, weeklyPaymentExpired } from "@/lib/weekly-meal-schedule";
import {splitFood} from "@/lib/settlement";
import {mealSnapshot} from "@/lib/menu-price";
import { deliveryPhone } from "@/lib/order-calling";
import { checkWalletQuote, CheckoutError, priceCheckout, previousCheckout, redeemCoupon, saveCheckout } from "@/lib/checkout-pricing";
import {hasOnlineCourier,NO_COURIER_MESSAGE} from "@/lib/delivery-availability";
import {slotAllowed,componentsAllowed,DELIVERY_WINDOW_POLICY} from "@/lib/service-windows";
import { scheduleCourierOffers } from "@/lib/courier-offers";
import { scheduleEntityPush } from "@/lib/web-push";
import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { rejectCrossOrigin, serviceUnavailable } from "@/lib/http";
import { customerDeliveryDistance } from "@/lib/customer-service-area";
import { CUSTOMER_DELIVERY_RADIUS_METERS, CANCELLATION_CUTOFF_HOURS, CANCELLATION_OPERATION_FEE_INR, lockWallet, mealDeliveryInstant, mealPriceAllowed } from "@/lib/marketplace-rules";
import { prisma } from "@/lib/prisma";
import { checkoutFunds } from "@/lib/pilot-wallet";

export const runtime = "nodejs";
const subscriptionSchema = z.object({ cod:z.boolean().optional(), skipWallet:z.literal(true).optional(), quoteId:z.string().uuid().optional(), addressId:z.string().uuid().optional(), couponCode: z.string().max(40).optional(), menuIds: z.array(z.string().uuid()).min(3).max(7), quantity: z.number().int().min(1).max(MAX_BATCH_MEALS).default(1) });

function orderNumber(testPlan=false) {
  return (testPlan?"TEST-LIFE-":"PS-") + Date.now().toString(36).toUpperCase() + "-" + randomBytes(2).toString("hex").toUpperCase();
}

export async function POST(request: Request) {
  const originError = rejectCrossOrigin(request);
  if (originError) return originError;
  const user = await getCurrentUser();
  if (!user || user.role !== "CUSTOMER" || user.status !== "ACTIVE") return NextResponse.json({ error: "Sign in with an active customer account to start a meal plan." }, { status: 403 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Choose at least three available menu days." }, { status: 400 }); }
  const parsed = subscriptionSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Choose meals on 3 to 7 different days. Five servings on one day still count as one meal day." }, { status: 400 });

  try {
    const replay = await prisma.$transaction(tx => previousCheckout(tx, user.id, parsed.data.quoteId, parsed.data));
    if (replay) return NextResponse.json(replay, { status: 201 });
    if (parsed.data.cod) throw new CheckoutError("Weekly plans must be paid before cooking.");
    const [address, menus] = await Promise.all([
      prisma.address.findFirst({ where: { userId: user.id, id:parsed.data.addressId }, orderBy: savedAddressOrder }),
      prisma.menu.findMany({ where: { id: { in: parsed.data.menuIds } }, include: { meal: true, cycle: true, kitchen: { include: { mother: { include: { user: true } } } } } }),
    ]);
    if (!address) return NextResponse.json({ error: "Add a delivery address before selecting a weekly meal plan." }, { status: 409 });
    if (!deliveryPhone(address.phone)) return NextResponse.json({error:"Add a valid delivery phone number before checkout."},{status:409});
    if (address.latitude === null || address.longitude === null) return NextResponse.json({ error: "Set your delivery pin before choosing a meal plan." }, { status: 409 });
    if (menus.length !== parsed.data.menuIds.length) return NextResponse.json({ error: "One of those menu days is no longer available. Refresh and choose again." }, { status: 409 });
    const kitchenId = menus[0]?.kitchenId;
    if (!kitchenId || menus.some((menu) => menu.kitchenId !== kitchenId)) return NextResponse.json({ error: "A weekly plan must be from one mother-led kitchen." }, { status: 400 });
    const kitchen = menus[0]!.kitchen;
    if (sameWorkspaceIdentity(user,kitchen.mother.user)) return NextResponse.json({error:"Choose another kitchen. You cannot subscribe to your own kitchen."},{status:409});
    if (kitchen.verificationStatus !== "APPROVED" || !kitchen.isAcceptingOrders || kitchen.mother.user.status !== "ACTIVE" || kitchen.latitude === null || kitchen.longitude === null) {
      return NextResponse.json({ error: "This kitchen is not ready to accept a weekly plan." }, { status: 409 });
    }
    const distance = customerDeliveryDistance(address,kitchen);
    if (distance === null || !Number.isFinite(distance) || distance > CUSTOMER_DELIVERY_RADIUS_METERS) return NextResponse.json({ error: "This kitchen is outside its " + (CUSTOMER_DELIVERY_RADIUS_METERS / 1000).toFixed(1) + " km neighbourhood delivery area." }, { status: 409 });
    if(new Set(menus.map(m=>m.mealPeriod)).size!==1)return NextResponse.json({error:"Choose one meal period per plan. Create separate breakfast, lunch or dinner plans."},{status:400});
    const sorted = [...menus].sort((a, b) => a.serviceDate.getTime() - b.serviceDate.getTime());
    if (new Set(sorted.map((menu) => menu.serviceDate.toISOString().slice(0, 10))).size !== sorted.length) return NextResponse.json({ error: "Choose one meal on each selected day." }, { status: 400 });
    const now = new Date();
    const weekEnd = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    for (const menu of sorted) {
      if (menu.meal.oneTimeOnly) return NextResponse.json({ error: "This special is available for one-time orders only. Choose regular menus for a subscription." }, { status: 409 });
      const scheduledFor = mealDeliveryInstant(menu.serviceDate, menu.deliveryTime);
      if (!componentsAllowed(menu.mealPeriod,menu.meal.components) || !mealPriceAllowed(menu.meal.tier, Number(menu.meal.price),menu.mealPeriod,menu.meal.kitchenNet==null?null:Number(menu.meal.kitchenNet))) return NextResponse.json({ error: "A selected menu needs a mother update before it can be reserved. Choose a meal with a valid starting price." }, { status: 409 });
      if (!menu.isAvailable || !menu.meal.isAvailable || menu.stockCount < parsed.data.quantity || menu.cycle.status !== "PUBLISHED" || !slotAllowed(menu.mealPeriod,menu.deliveryTime) || weeklyPaymentExpired(weeklyMealSchedule(scheduledFor, kitchen.weeklyCookingLeadMinutes).paymentDueAt, now) || scheduledFor > weekEnd) {
        return NextResponse.json({ error: "Weekly plans need available menus for upcoming delivery days. Refresh the kitchen menu." }, { status: 409 });
      }
    }
    const fullPlan=weeklyCheckoutAvailable(user.email);
    const testPlan=fullPlan&&weeklyCheckoutMode()==="test";
    const sharedDeadline=fullPlanDeadline(sorted.map(m=>weeklyMealSchedule(mealDeliveryInstant(m.serviceDate,m.deliveryTime),kitchen.weeklyCookingLeadMinutes).paymentDueAt),now);
    const planPolicy=fullPlan?{fullPlanPaymentVersion:1,planPaymentDeadline:sharedDeadline.toISOString()}:{};
    const dayNames = sorted.map((menu) => new Intl.DateTimeFormat("en-IN", { weekday: "long", timeZone: "UTC" }).format(menu.serviceDate));
    const result = await prisma.$transaction(async (tx) => {
      await lockWallet(tx, user.id);
      const previous = await previousCheckout<{ subscriptionId: string; orders: { id: string; orderNumber: string; scheduledFor: string; amountDue: number }[] }>(tx, user.id, parsed.data.quoteId, parsed.data);
      if (previous) return previous;
      const skipWallet=parsed.data.skipWallet===true;
      if(fullPlan&&!skipWallet) throw new CheckoutError("Reserve first and pay the full subscription total in Orders. Refresh your quote.");
      if(skipWallet&&!parsed.data.quoteId) throw new CheckoutError("Review the payment total before confirming.");
      const settings=await tx.kitchen.findUniqueOrThrow({where:{id:kitchenId},select:{id:true,deliveryFeePaise:true,deliveryPerKmPaise:true,ownFleet:true,city:true,latitude:true,longitude:true}});
      const fee=configuredKitchenFee(settings,distance / 1000);
      const pricing = await priceCheckout(tx, user.id, { ...(skipWallet?{skipWallet:true}:{}), included:sorted.map(m=>m.meal.kitchenNet!=null),target: "menus:" + sorted.map(m => m.id).sort().join(",") + ":" + parsed.data.quantity + ":" + address.id, food: sorted.map(m => foodOnlyPrice(m.meal) * parsed.data.quantity), distanceKm: distance / 1000, couponCode: parsed.data.couponCode, ...kitchenFeeInput(fee),...(settings.ownFleet?{ownFleet:true}:{}) }, parsed.data.quoteId);
      if(pricing.platformFee>0 && !parsed.data.quoteId) throw new CheckoutError("Review the total with the platform fee before confirming.");
      const total = pricing.total;
      if(!await hasOnlineCourier(settings,tx))throw new Error("NO_COURIER");
      const funds = skipWallet ? {available:0} : await checkoutFunds(tx, user.id);
      checkWalletQuote(pricing,funds.available,parsed.data.quoteId);
      let remainingWallet = funds.available;
      const plan = await tx.mealPlan.create({ data: {
        name: kitchen.name + " · " + sorted.length + " day plan",
        description: "One-week reservation with selected daily meals. Renew manually; this pilot does not auto-renew.",
        cadence: "WEEKLY", mealCount: sorted.length, price: total, currency: "INR",
      } });
      const firstDelivery = mealDeliveryInstant(sorted[0]!.serviceDate, sorted[0]!.deliveryTime);
      const lastDelivery = mealDeliveryInstant(sorted[sorted.length - 1]!.serviceDate, sorted[sorted.length - 1]!.deliveryTime);
      const subscription = await tx.subscription.create({ data: {
        customerId: user.id, mealPlanId: plan.id, kitchenId,
        weeklyDays: dayNames, cancellationCutoffHours: CANCELLATION_CUTOFF_HOURS,
        cancellationOperationFee: CANCELLATION_OPERATION_FEE_INR,
        startsAt: firstDelivery, endsAt: lastDelivery,
        preferences: { menuIds: sorted.map((menu) => menu.id), servingsPerDay: parsed.data.quantity, renewal: "MANUAL" },
        policySnapshot: { ...planPolicy, ...DELIVERY_WINDOW_POLICY, cutoffHours: CANCELLATION_CUTOFF_HOURS, operationFeeINR: CANCELLATION_OPERATION_FEE_INR, dailyPlatformFeesINR:pricing.platformFees, dailyDeliveryFeesINR: pricing.delivery, feeRule: pricing.feeRule, couponCode: pricing.couponCode },
      } });
      const createdOrders = [];
      for (const [index, menu] of sorted.entries()) {
        const scheduledFor = mealDeliveryInstant(menu.serviceDate, menu.deliveryTime);
        const { cookingAt, paymentDueAt } = weeklyMealSchedule(scheduledFor, kitchen.weeklyCookingLeadMinutes);
        if (weeklyPaymentExpired(paymentDueAt)) throw new CheckoutError("The payment deadline passed for a selected meal. Choose another day.");
        const reserved = await tx.menu.updateMany({ where: { id: menu.id, isAvailable: true, stockCount: { gte: parsed.data.quantity } }, data: { stockCount: { decrement: parsed.data.quantity } } });
        if (reserved.count !== 1) throw new Error("MENU_SOLD_OUT");
        const daySubtotal = foodOnlyPrice(menu.meal) * parsed.data.quantity;
        const dayTotal = pricing.totals[index];
        const {walletApplied:walletUsed,amountDue:due,remaining}=allocateCredit(dayTotal,remainingWallet);
        remainingWallet=remaining;
        const id = orderNumber(testPlan);
        const created = await tx.order.create({ data: {
          orderNumber: id, customerId: user.id, motherId: kitchen.motherId, kitchenId, ownFleet:settings.ownFleet, addressId: address.id, subscriptionId: subscription.id,
          status: "ORDER_PLACED", paymentStatus: due === 0 ? "CAPTURED" : "PENDING", scheduledFor, weeklyPaymentDueAt: paymentDueAt,
          subtotal: daySubtotal, deliveryFee: pricing.delivery[index], discountAmount: pricing.discounts[index], taxAmount: 0, totalAmount: dayTotal, currency: "INR",
          policySnapshot: { ...planPolicy, ...orderCommissionPolicy, maxLocalMealUnits:MAX_BATCH_MEALS, reservationMinutes: 120, ...(pricing.coinsUsed?{coinsUsed:Math.round(pricing.discounts[index]*100)}:{}), ...promotionalKitchenSnapshot(menu.meal.kitchenNet==null?splitFood(daySubtotal):mealSnapshot(menu.meal.kitchenNet,parsed.data.quantity),pricing.distanceKm,Math.max(0,pricing.delivery[index]-(pricing.deliveryDiscount?pricing.discounts[index]:0)),fee,false,pricing.deliveryValueSavings[index]),platformFeePaise:Math.round(pricing.platformFees[index]*100),cookingAt: cookingAt.toISOString(), feeRule: pricing.feeRule, couponCode: pricing.couponCode, cutoffHours: CANCELLATION_CUTOFF_HOURS, operationFeeINR: CANCELLATION_OPERATION_FEE_INR, cancellation: "Cancel at least four hours before cooking; eligible paid value less the ₹5 processing fee returns to the original payment sources." },
          items: { create: { mealId: menu.mealId, mealName: menu.meal.name, quantity: parsed.data.quantity, unitPrice: foodOnlyPrice(menu.meal), lineTotal: daySubtotal, dietarySnapshot: { category: menu.meal.category, tier: menu.meal.tier, components: menu.meal.components, allergens: menu.meal.allergens, menuId: menu.id,mealPeriod:menu.mealPeriod } } },
          ...(due > 0 ? { payments: { create: { provider:"not_configured", status: "PENDING", amount: due, currency: "INR" } } } : {}),
          events: { create: { actorUserId: user.id, status: "ORDER_PLACED", detail: due === 0 ? "Weekly meal day reserved using existing wallet credit." : "Meal reserved only. Cooking will begin after payment confirmation. Pay the outstanding balance from Orders." } },
        } });
        if (walletUsed > 0) await tx.walletLedgerEntry.create({ data: {
          userId: user.id, orderId: created.id, subscriptionId: subscription.id, direction: "DEBIT", amount: walletUsed,
          reference: "subscription:" + subscription.id + ":order:" + created.id, description: "Wallet applied to " + created.orderNumber,
        } });
        if(due===0 && sameDay(scheduledFor))await tx.notification.create({ data: { userId: kitchen.mother.userId, emailPending:false,title:due===0?"Weekly meal paid":"Weekly meal reserved · do not prepare", body: created.orderNumber + " · " + parsed.data.quantity + " serving(s) of " + menu.meal.name, kind: "ORDER", entityId: created.id } });
        createdOrders.push({ id: created.id, orderNumber: created.orderNumber, scheduledFor: scheduledFor.toISOString(), paymentDueAt: fullPlan?sharedDeadline.toISOString():new Date(Math.min(paymentDueAt.getTime(), Date.now()+7200000)).toISOString(), amountDue: due });
      }
      await tx.notification.create({data:{userId:user.id,entityId:subscription.id,kind:"MEAL_PLAN",
        ...planConfirmation(createdOrders),emailPending:false}});
      if(remainingWallet<funds.available && createdOrders.every(day=>day.amountDue===0))await tx.notification.create({data:receiptNotice(user.id,subscription.id,"PLAN_WALLET")});
      await redeemCoupon(tx, user.id, pricing, createdOrders.map(order => order.id));
      const response = { subscriptionId: subscription.id, orders: createdOrders };
      await saveCheckout(tx, user.id, parsed.data.quoteId, parsed.data, response);
      return response;
    });
    scheduleEntityPush([result.subscriptionId,...result.orders.map(order => order.id)]);
    scheduleCourierOffers(result.orders.map(order => order.id));
    return NextResponse.json({ created: true, ...result, message: result.orders.some(day=>day.amountDue>0)?"Your meal days are reserved only. Cooking starts after payment confirmation. Pay in Orders before the deadline.":"Your one-week plan is paid for " + sorted.length + " delivery days. Renew manually next week; no automatic payment is scheduled." }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message==="Insufficient kitchen share for delivery")return NextResponse.json({error:"This order does not cover the kitchen delivery share. Review the total again."},{status:409});
    if (error instanceof CheckoutError) return NextResponse.json({ error: error.message }, { status: 409 });
    if(error instanceof Error&&error.message==="NO_COURIER")return NextResponse.json({error:NO_COURIER_MESSAGE},{status:409});
    if (error instanceof Error && error.message === "MENU_SOLD_OUT") return NextResponse.json({ error: "One selected day sold out while the plan was being saved. Refresh the menu and try again." }, { status: 409 });
    console.error("Paustik weekly subscription creation failed.", error instanceof Error ? error.name : "unknown error");
    return serviceUnavailable();
  }
}
