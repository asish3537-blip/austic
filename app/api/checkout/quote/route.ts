import {savedAddressOrder} from "@/lib/saved-address-identity";
import {fullPlanDeadline} from "@/lib/full-plan-payment";
import {weeklyCheckoutAvailable} from "@/lib/weekly-payment";
import {MAX_BATCH_MEALS} from "@/lib/dispatch-rules";
import {allocateCredit} from "@/lib/checkout-allocation";
import {configuredKitchenFee,kitchenFeeInput,promotionalKitchenSnapshot} from "@/lib/kitchen-delivery-policy";
import {splitFood} from "@/lib/settlement";
import {foodOnlyPrice} from "@/lib/menu-price";
import { approximateDistanceKm } from "@/lib/location-privacy";
import { weeklyMealSchedule, weeklyPaymentExpired } from "@/lib/weekly-meal-schedule";
import { mealDeliveryInstant } from "@/lib/marketplace-rules";
import {coinAccount} from "@/lib/coin-account";
import { deliveryPhone } from "@/lib/order-calling";
import {separateCharges} from "@/lib/bill-lines";
import {mealDeliveryDisplay} from "@/lib/meal-delivery-display";
import { checkoutFunds } from "@/lib/pilot-wallet";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { rejectCrossOrigin, serviceUnavailable } from "@/lib/http";
import { CUSTOMER_DELIVERY_RADIUS_METERS, lockWallet } from "@/lib/marketplace-rules";
import { customerDeliveryDistance } from "@/lib/customer-service-area";
import { CheckoutError, inputHash, priceCheckout } from "@/lib/checkout-pricing";
import {availableCheckoutOffers} from "@/lib/checkout-offers";
import {linkedOrderParties} from "@/lib/workspace-order-eligibility";

const schema = z.object({ cod:z.boolean().optional(), skipWallet:z.literal(true).optional(), addressId:z.string().uuid().optional(), menuIds: z.array(z.string().uuid()).min(1).max(7).optional(), productRequestId: z.string().uuid().optional(), quantity: z.number().int().min(1).max(MAX_BATCH_MEALS).default(1), couponCode: z.string().max(40).optional() }).refine(value => Boolean(value.menuIds) !== Boolean(value.productRequestId));
export async function POST(request: Request) {
  const blocked = rejectCrossOrigin(request);
  if (blocked) return blocked;
  const user = await getCurrentUser();
  if (!user || user.role !== "CUSTOMER" || user.status !== "ACTIVE") return NextResponse.json({ error: "Customer sign-in required." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Choose meals or a product request to review." }, { status: 400 });
  try {
    const x = parsed.data;
    const weekly = (x.menuIds?.length ?? 0) >= 3;
    if (x.cod && (!x.productRequestId || x.menuIds?.length)) return NextResponse.json({error:"Pay on delivery is only available for food products. Pay in advance for meals."},{status:409});
    const address = await prisma.address.findFirst({ where: { userId: user.id, id:x.addressId }, orderBy: savedAddressOrder });
    const menus = x.menuIds ? await prisma.menu.findMany({ where: { id: { in: x.menuIds } }, include: { meal: true, kitchen: true }, orderBy: { serviceDate: "asc" } }) : [];
    const product = x.productRequestId ? await prisma.productRequest.findFirst({ where: { id: x.productRequestId, customerId: user.id }, include: { address: true, product: { include: { meal: { include: { kitchen: true } } } } } }) : null;
    if (x.menuIds?.length===1&&menus.length===1&&!menus[0].meal.oneTimeOnly&&menus[0].releasedSingleServings<x.quantity) throw new CheckoutError("This meal is available through a weekly subscription. Choose a reserved single meal for a one-time order.");
    if (x.productRequestId && (!product || product.status !== "CUSTOMER_CONFIRM" || product.expiresAt <= new Date())) throw new CheckoutError("This product checkout has expired or is not ready. Choose the product again.");
    const destination = product?.address ?? address;
    const kitchen = product?.product.meal.kitchen ?? menus[0]?.kitchen;
    // Keep review eligibility aligned with both meal and product order authorization.
    const {mothers} = await linkedOrderParties(user.id);
    if (kitchen && mothers.includes(kitchen.motherId)) return NextResponse.json({error:"Choose another kitchen. You cannot order from your own kitchen."},{status:409});
    if (destination && !deliveryPhone(destination.phone)) {
      return NextResponse.json({ error: "Add a valid delivery phone number before checkout.", code: "DELIVERY_ADDRESS_UNAVAILABLE" }, { status: 409 });
    }
    if (!destination || destination.latitude === null || destination.longitude === null) return NextResponse.json({error:"Save your delivery pin before checkout.",code:"DELIVERY_ADDRESS_UNAVAILABLE"},{status:409});
    if (!kitchen || kitchen.latitude === null || kitchen.longitude === null) throw new CheckoutError("Choose an available kitchen with a pickup pin.");
    if (x.menuIds && (menus.length !== x.menuIds.length || menus.some(menu => menu.kitchenId !== kitchen.id))) throw new CheckoutError("Choose available menus from one kitchen.");
    const distance = customerDeliveryDistance(destination,kitchen);
    if (distance === null || !Number.isFinite(distance) || distance > CUSTOMER_DELIVERY_RADIUS_METERS) {
      return NextResponse.json({ error: "Delivery is unavailable to this address for the selected kitchen.", code: "DELIVERY_ADDRESS_UNAVAILABLE" }, { status: 409 });
    }
    const distanceKm = distance / 1000;
    if (x.skipWallet && x.cod) throw new CheckoutError("Choose an online checkout to change wallet use.");
    const fullPlan=weekly&&weeklyCheckoutAvailable(user.email);
    if(fullPlan&&!x.skipWallet) throw new CheckoutError("Reserve first and pay the full subscription total in Orders. Refresh your quote.");
    const paymentDeadlines = weekly ? menus.map(menu => weeklyMealSchedule(mealDeliveryInstant(menu.serviceDate, menu.deliveryTime), kitchen.weeklyCookingLeadMinutes).paymentDueAt) : [];
    if (paymentDeadlines.some(deadline => weeklyPaymentExpired(deadline))) throw new CheckoutError("The payment deadline passed for a selected meal. Choose another day.");
    const baseInput = { ...(x.cod?{cod:true}:{}), ...(x.skipWallet?{skipWallet:true}:{}), ...(product?{}:{included:menus.map(m=>m.meal.kitchenNet!=null)}),target: product ? `product:${product.id}:${product.version}` : `menus:${menus.map(menu => menu.id).sort().join(",")}:${x.quantity}:${destination.id}`, food: product ? [Number(product.unitPrice) * product.quantity] : menus.map(menu => foodOnlyPrice(menu.meal) * x.quantity), distanceKm, couponCode: (x.couponCode || "").trim().toUpperCase() };
    const result = await prisma.$transaction(async tx => {
      await lockWallet(tx, user.id);
      const funds = x.cod ? {review:false,available:0} : await checkoutFunds(tx, user.id);
      const settings=await tx.kitchen.findUniqueOrThrow({where:{id:kitchen.id},select:{id:true,deliveryFeePaise:true,deliveryPerKmPaise:true,ownFleet:true,city:true,latitude:true,longitude:true}});
      const fee=configuredKitchenFee(settings,distanceKm);
      const input={...baseInput,...kitchenFeeInput(fee),...(settings.ownFleet?{ownFleet:true}:{})};
      const pricing = await priceCheckout(tx, user.id, input);
      try { if(product)promotionalKitchenSnapshot(splitFood(pricing.food[0]),distanceKm,pricing.delivery[0],fee,true,pricing.deliveryValueSavings[0]); else menus.forEach((menu,index)=>{
        const net=menu.meal.kitchenNet==null?splitFood(pricing.food[index]).kitchenNetPaise:Math.round(Number(menu.meal.kitchenNet)*100)*x.quantity;
        promotionalKitchenSnapshot({kitchenNetPaise:net},distanceKm,pricing.delivery[index],fee,false,pricing.deliveryValueSavings[index]);
      }); } catch {throw new CheckoutError("This serving quantity does not cover the kitchen delivery share. Choose more servings or a closer kitchen.");}
      const {walletApplied,amountDue}=allocateCredit(pricing.total,funds.available,x.skipWallet);
      const quote = await tx.checkoutQuote.create({ data: { customerId: user.id, inputHash: inputHash(input), payload: {...pricing,walletApplied}, expiresAt: new Date(Date.now() + 15 * 60_000) } });
      const offers=await availableCheckoutOffers(tx,user.id,pricing.subtotal,pricing.deliveryFee);
      return { ...pricing, mealDeliveryDisplay:mealDeliveryDisplay(pricing.food,pricing.delivery), ...(product?{scheduledFor:product.scheduledFor.toISOString()}:{}), paymentDeadlines: paymentDeadlines.map(date => (fullPlan?fullPlanDeadline(paymentDeadlines):new Date(Math.min(date.getTime(),Date.now()+7200000))).toISOString()), addressId:destination.id, fullPlan, skipWallet:x.skipWallet, deliveryAddress:`${destination.label} · ${destination.recipientName} · ${destination.addressLine1}, ${destination.locality}, ${destination.city} ${destination.pinCode}`, availableCoins:pricing.coinsUsed??(await coinAccount(tx,user.id)).total, cod:Boolean(x.cod), walletReview: funds.review, charges:separateCharges(pricing), offers, quoteId: quote.id, expiresAt: quote.expiresAt, walletApplied, amountDue,eligibleCredit:funds.available };
    });
    return NextResponse.json({ ...result, distanceKm: approximateDistanceKm(result.distanceKm) }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    if (error instanceof CheckoutError) return NextResponse.json({ error: error.message }, { status: 409 });
    return serviceUnavailable();
  }
}
