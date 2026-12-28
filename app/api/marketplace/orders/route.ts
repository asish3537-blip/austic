import {razorpayConfig} from "@/lib/razorpay";
import {codProvider,singleMealCodPolicy} from "@/lib/cod";
import {MAX_BATCH_MEALS} from "@/lib/dispatch-rules";
import {orderCommissionPolicy} from "@/lib/order-commission";
import {allocateCredit} from "@/lib/checkout-allocation";
import {sameDay} from "@/lib/meal-dispatch-day";
import {receiptNotice} from "@/lib/meal-email-policy";
import {configuredKitchenFee,kitchenFeeInput,kitchenDeliverySnapshot} from "@/lib/kitchen-delivery-policy";
import {foodOnlyPrice} from "@/lib/menu-price";
import {sameWorkspaceIdentity} from "@/lib/role-workspace-policy";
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
import { prisma } from "@/lib/prisma";
import { checkoutFunds } from "@/lib/pilot-wallet";
import { customerDeliveryDistance } from "@/lib/customer-service-area";
import { CUSTOMER_DELIVERY_RADIUS_METERS, CANCELLATION_CUTOFF_HOURS, CANCELLATION_OPERATION_FEE_INR, lockWallet, mealDeliveryInstant, mealPriceAllowed } from "@/lib/marketplace-rules";

export const runtime = "nodejs";
const orderSchema = z.object({ menuId: z.string().uuid(), cod:z.boolean().optional(), skipWallet:z.literal(true).optional(), quoteId:z.string().uuid().optional(), addressId:z.string().uuid().optional(), couponCode: z.string().max(40).optional(), quantity: z.number().int().min(1).max(MAX_BATCH_MEALS) });

export async function POST(request: Request) {
  const originError = rejectCrossOrigin(request);
  if (originError) return originError;
  const user = await getCurrentUser();
  if (!user || user.role !== "CUSTOMER" || user.status !== "ACTIVE") {
    return NextResponse.json({ error: "Sign in with an active customer account to place an order." }, { status: 403 });
  }
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Choose a meal and quantity." }, { status: 400 }); }
  const parsed = orderSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Choose a valid menu item and quantity." }, { status: 400 });

  try {
    const replay = await prisma.$transaction(tx => previousCheckout(tx, user.id, parsed.data.quoteId, parsed.data));
    if (replay) return NextResponse.json(replay, { status: 201 });
    const [address, menu] = await Promise.all([
      prisma.address.findFirst({ where: { userId: user.id, id:parsed.data.addressId }, orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }] }),
      prisma.menu.findUnique({
        where: { id: parsed.data.menuId },
        include: { meal: true, cycle: true, kitchen: { include: { mother: { include: { user: true } } } } },
      }),
    ]);
    if (!address) return NextResponse.json({ error: "Add a delivery address to your account before placing an order." }, { status: 409 });
    if (!deliveryPhone(address.phone)) return NextResponse.json({error:"Add a valid delivery phone number before checkout."},{status:409});
    if (!menu || !menu.isAvailable || !menu.meal.isAvailable || (menu.meal.oneTimeOnly ? menu.stockCount : menu.releasedSingleServings) < parsed.data.quantity || menu.cycle.status !== "PUBLISHED") {
      return NextResponse.json({ error: "That meal is no longer available. Refresh the menu and choose another serving." }, { status: 409 });
    }
    if (!menu.meal.oneTimeOnly && (!componentsAllowed(menu.mealPeriod,menu.meal.components) || !mealPriceAllowed(menu.meal.tier, Number(menu.meal.price),menu.mealPeriod,menu.meal.kitchenNet==null?null:Number(menu.meal.kitchenNet)))) return NextResponse.json({ error: "This older menu needs a mother update before orders can be accepted. Choose a meal with a valid starting price." }, { status: 409 });
    if (sameWorkspaceIdentity(user,menu.kitchen.mother.user)) return NextResponse.json({error:"Choose another kitchen. You cannot order from your own kitchen."},{status:409});
    if (menu.kitchen.verificationStatus !== "APPROVED" || !menu.kitchen.isAcceptingOrders || menu.kitchen.mother.user.status !== "ACTIVE") {
      return NextResponse.json({ error: "This kitchen is not accepting orders right now." }, { status: 409 });
    }
    if (menu.kitchen.latitude === null || menu.kitchen.longitude === null) {
      return NextResponse.json({ error: "This kitchen is still setting its pickup pin. Try another nearby kitchen." }, { status: 409 });
    }
    if (address.latitude === null || address.longitude === null) {
      return NextResponse.json({ error: "Set your delivery pin before checkout so the courier can use the delivery geofence." }, { status: 409 });
    }
    const kitchenDistance = customerDeliveryDistance(address,menu.kitchen);
    if (kitchenDistance === null || !Number.isFinite(kitchenDistance) || kitchenDistance > CUSTOMER_DELIVERY_RADIUS_METERS) return NextResponse.json({ error: "This kitchen is outside its " + (CUSTOMER_DELIVERY_RADIUS_METERS / 1000).toFixed(1) + " km neighbourhood delivery area." }, { status: 409 });
    if (!menu.meal.oneTimeOnly && menu.releasedSingleServings < parsed.data.quantity) return NextResponse.json({error:"This meal is available through a weekly subscription. Choose an available single meal to order."},{status:409});
    const subtotal = foodOnlyPrice(menu.meal) * parsed.data.quantity;
    const scheduledFor = mealDeliveryInstant(menu.serviceDate, menu.deliveryTime);
    if (!slotAllowed(menu.mealPeriod,menu.deliveryTime)||scheduledFor.getTime()<Date.now()+30*60000) return NextResponse.json({ error: "Choose a valid meal period and delivery at least 30 minutes ahead. Dinner ends at 21:00 IST." }, { status: 409 });
    const orderNumber = "PS-" + Date.now().toString(36).toUpperCase() + "-" + randomBytes(2).toString("hex").toUpperCase();
    const cash=parsed.data.cod===true;
    if(cash&&!razorpayConfig()?.id.startsWith("rzp_live_"))throw new CheckoutError("Pay on delivery is currently unavailable. Choose advance payment.");
    if(cash&&parsed.data.skipWallet)throw new CheckoutError("Choose an online checkout to change wallet use.");
    const result = await prisma.$transaction(async (tx) => {
      await lockWallet(tx, user.id);
      const previous = await previousCheckout(tx, user.id, parsed.data.quoteId, parsed.data);
      if (previous) return previous;

      const settings=await tx.kitchen.findUniqueOrThrow({where:{id:menu.kitchenId},select:{id:true,deliveryFeePaise:true,deliveryPerKmPaise:true,ownFleet:true,city:true,latitude:true,longitude:true}});
      const fee=configuredKitchenFee(settings,kitchenDistance / 1000);
      if (!await hasOnlineCourier(settings, tx)) throw new Error("NO_COURIER");
      const pricing = await priceCheckout(tx, user.id, { ...(cash?{cod:true}:{}), ...(parsed.data.skipWallet?{skipWallet:true}:{}), included:[menu.meal.kitchenNet!=null],target: "menus:" + menu.id + ":" + parsed.data.quantity + ":" + address.id, food: [subtotal], distanceKm: kitchenDistance / 1000, couponCode: parsed.data.couponCode, ...kitchenFeeInput(fee),...(settings.ownFleet?{ownFleet:true}:{}) }, parsed.data.quoteId);
      if(pricing.platformFee>0 && !parsed.data.quoteId) throw new CheckoutError("Review the total with the platform fee before confirming.");
      const total = pricing.total;
      if(parsed.data.skipWallet&&!parsed.data.quoteId)throw new CheckoutError("Review your payment choice.");
      const funds = cash || parsed.data.skipWallet ? {available:0} : await checkoutFunds(tx, user.id);
      checkWalletQuote(pricing,funds.available,parsed.data.quoteId);
      const {walletApplied:walletUsed,amountDue}=allocateCredit(total,funds.available);
      const reserved = await tx.menu.updateMany({
        where: { id: menu.id, isAvailable: true, meal: {oneTimeOnly:menu.meal.oneTimeOnly}, ...(menu.meal.oneTimeOnly ? {stockCount:{gte:parsed.data.quantity}} : {releasedSingleServings:{gte:parsed.data.quantity}}) },
        data: menu.meal.oneTimeOnly ? {stockCount:{decrement:parsed.data.quantity}} : {releasedSingleServings:{decrement:parsed.data.quantity}},
      });
      if (reserved.count !== 1) throw new Error("MENU_SOLD_OUT");
      const created = await tx.order.create({
        data: {
          orderNumber,
          customerId: user.id,
          motherId: menu.kitchen.motherId,
          kitchenId: menu.kitchenId, ownFleet:settings.ownFleet,
          addressId: address.id,
          status: "ORDER_PLACED",
          paymentStatus: amountDue === 0 ? "CAPTURED" : "PENDING",
          scheduledFor,
          subtotal,
          deliveryFee: pricing.delivery[0],
          discountAmount: pricing.discount,
          taxAmount: 0,
          totalAmount: total,
          currency: "INR",
          policySnapshot: { ...orderCommissionPolicy, maxLocalMealUnits:MAX_BATCH_MEALS, ...(cash?singleMealCodPolicy:{reservationMinutes:120,paymentMode:"PAYMENT_PROVIDER_NOT_CONFIGURED"}), ...(pricing.coinsUsed?{coinsUsed:Math.round(pricing.discounts[0]*100)}:{}), ...DELIVERY_WINDOW_POLICY, ...kitchenDeliverySnapshot(menu.meal.kitchenNet==null?splitFood(subtotal):mealSnapshot(menu.meal.kitchenNet,parsed.data.quantity),pricing.distanceKm,Math.max(0,pricing.delivery[0]-(pricing.deliveryDiscount?pricing.discounts[0]:0)),fee),platformFeePaise:Math.round(pricing.platformFees[0]*100),feeRule: pricing.feeRule, couponCode: pricing.couponCode, mealPeriod:menu.mealPeriod, cancellation: "Cancel at least four hours before the scheduled delivery. Eligible payments return to their original sources, less a fee of up to ₹5.", cutoffHours: CANCELLATION_CUTOFF_HOURS, operationFeeINR: CANCELLATION_OPERATION_FEE_INR },
          items: { create: { mealId: menu.mealId, mealName: menu.meal.name, quantity: parsed.data.quantity, unitPrice: foodOnlyPrice(menu.meal), lineTotal: subtotal, dietarySnapshot: { category: menu.meal.category, tier: menu.meal.tier, components: menu.meal.components, allergens: menu.meal.allergens, menuId: menu.id, releasedWeeklyServing: !menu.meal.oneTimeOnly,mealPeriod:menu.mealPeriod } } },
          ...(amountDue > 0 ? { payments: { create: { provider:cash?codProvider:"not_configured", status: "PENDING", amount: amountDue, currency: "INR" } } } : {}),
          events: { create: { actorUserId: user.id, status: "ORDER_PLACED", detail: amountDue === 0 ? "Customer used wallet credit to settle this order." : cash?"Single meal ordered. Pay Paustik by UPI at delivery.":"Meal reserved. Cooking starts only after payment confirmation." } },
        },
      });
      if (walletUsed > 0) await tx.walletLedgerEntry.create({ data: { userId: user.id, orderId: created.id, direction: "DEBIT", amount: walletUsed, reference: "order:" + created.id, description: "Wallet applied to " + created.orderNumber } });
      if((amountDue===0 || cash) && sameDay(scheduledFor))await tx.notification.create({
        data: { userId: menu.kitchen.mother.userId, emailPending:false, title: amountDue===0?"New paid meal order":"New single meal · pay on delivery (UPI)", body: orderNumber + " · " + parsed.data.quantity + " serving(s) of " + menu.meal.name, kind: "ORDER", entityId: created.id },
      });
      if(walletUsed>0 && amountDue===0)await tx.notification.create({data:receiptNotice(user.id,created.id,"MEAL_WALLET")});
      await tx.notification.create({ data: { userId: user.id, emailPending:false, title:amountDue===0?"Meal paid":cash?"Meal order placed · pay on delivery":"Meal reserved · payment pending", body:created.orderNumber+(amountDue===0?" · Paid. Awaiting kitchen confirmation.":cash?" · Pay ₹"+amountDue.toFixed(2)+" by UPI at delivery.":" · Pay ₹"+amountDue.toFixed(2)+" in Orders to confirm. Cooking has not started."), kind: "ORDER", entityId: created.id } });
      await redeemCoupon(tx, user.id, pricing, [created.id]);
      const response = { created: true, orderId: created.id, orderNumber: created.orderNumber, total, walletApplied: walletUsed, amountDue, currency: "INR", paymentStatus: created.paymentStatus, message: amountDue>0?(cash?"Order placed. Pay by UPI at delivery.":"Reserved only. Cooking starts after payment confirmation."):"Paid. Awaiting kitchen confirmation." };
      await saveCheckout(tx, user.id, parsed.data.quoteId, parsed.data, response);
      return response;
    });
    scheduleEntityPush([String(result.orderId)]);
    scheduleCourierOffers([String(result.orderId)]);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message==="Insufficient kitchen share for delivery")return NextResponse.json({error:"This order does not cover the kitchen delivery share. Review the total again."},{status:409});
    if (error instanceof CheckoutError) return NextResponse.json({ error: error.message }, { status: 409 });
    if(error instanceof Error && error.message === "NO_COURIER")return NextResponse.json({error:NO_COURIER_MESSAGE},{status:409});
    if (error instanceof Error && error.message === "MENU_SOLD_OUT") return NextResponse.json({ error: "That meal just sold out. Refresh the menu to see remaining servings." }, { status: 409 });
    console.error("Paustik order creation failed.", error instanceof Error ? error.name : "unknown error");
    return serviceUnavailable();
  }
}
