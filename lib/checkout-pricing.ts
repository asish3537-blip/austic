import {deliveryValueDiscount,DELIVERY_VALUE_PRICING_VERSION,type DeliveryValueDiscount} from "./delivery-value-discount";
import {coinAccount} from "./coin-account";
import {coinSavings} from "./customer-coins";
import {validKitchenFee} from "./kitchen-delivery-policy";
import {distanceFare} from "./delivery-fares";
import {splitFood} from "./settlement";
import {includedDelivery} from "./menu-price";
import {stageFor,stageSaving} from "@/lib/delivery-promos";
import { createHash } from "node:crypto";
import type { Prisma } from "@/app/generated/prisma/client";
import { DEFAULT_DISPATCH, allocateDiscount, couponDiscount, deliveryQuote } from "@/lib/dispatch-rules";
import { loadDispatchPolicy } from "@/lib/dispatch-policy";

type Tx = Prisma.TransactionClient;
export class CheckoutError extends Error {}
export type PricingInput = { groupedDelivery?:boolean; ownFleet?:boolean; kitchenDeliveryFeePaise?:number; cod?:boolean; skipWallet?:boolean; included?:boolean[]; target: string; food: number[]; distanceKm: number; couponCode?: string };
export type CheckoutPricing = {
  deliveryValueSavings:DeliveryValueDiscount[]; deliveryValueSavingsPaise:number; deliveryDiscount?:boolean; walletApplied?:number; coinsUsed?:number; platformFees: number[]; platformFee: number; food: number[]; delivery: number[]; discounts: number[]; totals: number[];
  subtotal: number; deliveryFee: number; discount: number; total: number;
  couponId: string | null; couponCode: string; distanceKm: number;
  feeRule: { deliveryValuePricingVersion?:number; baseFee: number; includedKm: number; perKm: number; maximumFee: number; method: string; included?:boolean; firstDeliveryFree?: boolean; configuredFeePaise?:number; groupedDeliveryPaise?:number };
};
const round = (value: number) => Math.round(value * 100) / 100;
export const inputHash = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");

export async function validateCoupon(tx: Tx, customerId: string, code: string, food: number, delivery: number) {
  if (!code) return null;
  await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${"coupon:" + code},0))`;
  const coupon = await tx.coupon.findUnique({ where: { code } });
  const now = new Date();
  if (!coupon || !coupon.isActive || coupon.startsAt > now || coupon.endsAt <= now) throw new CheckoutError("This coupon is unavailable or has expired.");
  if (food < Number(coupon.minimumSpend)) throw new CheckoutError(`This coupon needs food worth at least ₹${coupon.minimumSpend}.`);
  const stage=stageFor(coupon.kind);
  const [totalUses, personalUses, earlierOrders] = await Promise.all([
    tx.couponRedemption.count({ where: { couponId: coupon.id } }),
    tx.couponRedemption.count({ where: { couponId: coupon.id, customerId } }),
    (stage||coupon.firstOrderOnly) ? tx.order.count({ where: { customerId, status: { notIn: ["CANCELLED", "FAILED"] } } }) : Promise.resolve(0),
  ]);
  if (totalUses >= coupon.usageLimit || personalUses >= coupon.perCustomerLimit || (stage?earlierOrders!==stage-1:earlierOrders>0)) throw new CheckoutError("This coupon's usage limit or first-order eligibility has been reached.");
  if(stage){if(delivery<=0)throw new CheckoutError("No delivery charge to discount.");return {coupon,discount:stageSaving(delivery,Number(coupon.value),Number(coupon.maximumDiscount))}}
  return { coupon, discount: couponDiscount(coupon.kind, Number(coupon.value), Number(coupon.maximumDiscount), food, delivery) };
}

export async function priceCheckout(tx: Tx, customerId: string, input: PricingInput, quoteId?: string): Promise<CheckoutPricing> {
  const code = (input.couponCode || "").trim().toUpperCase();
  const coins=code==="PAUSTIK:COINS";
  const normalized = { ...input, couponCode: code };
  const flat=input.kitchenDeliveryFeePaise;
  if(flat!==undefined&&!validKitchenFee(flat))throw new CheckoutError("Invalid kitchen delivery fee.");
  if (quoteId) {
    const quote = await tx.checkoutQuote.findUnique({ where: { id: quoteId } });
    if (!quote || quote.customerId !== customerId || quote.inputHash !== inputHash(normalized) || quote.expiresAt <= new Date()) throw new CheckoutError("Your checkout quote changed or expired. Review the total again.");
    const saved = quote.payload as unknown as CheckoutPricing;
    if(saved.feeRule.deliveryValuePricingVersion!==DELIVERY_VALUE_PRICING_VERSION||!Array.isArray(saved.deliveryValueSavings)||saved.deliveryValueSavings.length!==input.food.length)throw new CheckoutError("Review the updated delivery discount before confirming.");
    if((flat!==undefined ? saved.feeRule.method!=="KITCHEN_FLAT_V1"||saved.feeRule.configuredFeePaise!==flat : saved.feeRule.method==="KITCHEN_FLAT_V1"||input.target.startsWith("menus:")&&saved.feeRule.method!=="SHARED_5KM_V1")||!Array.isArray(saved.platformFees)||saved.platformFees.length!==input.food.length||input.food.some((amount,i)=>Math.round(saved.platformFees[i]*100)!==splitFood(amount).platformFeePaise)) throw new CheckoutError("Review the updated checkout total before confirming.");
    if((saved.feeRule.groupedDeliveryPaise??0)!==(input.groupedDelivery?1000:0))throw new CheckoutError("Review the updated grouped delivery fee.");
    if(saved.feeRule.firstDeliveryFree && await tx.order.count({where:{customerId,status:{notIn:["CANCELLED","FAILED"]}}})>0) throw new CheckoutError("Your first-order delivery offer changed. Review a fresh checkout total.");
    if(coins){
      if(!saved.coinsUsed||saved.coinsUsed!==Math.round(saved.discount*100)||saved.coinsUsed>(await coinAccount(tx,customerId)).total)throw new CheckoutError("Your coin balance changed. Review a fresh total.");
      return saved;
    }
    const eligible = await validateCoupon(tx, customerId, code, saved.subtotal, saved.deliveryFee);
    if ((eligible?.discount ?? 0) !== saved.discount) throw new CheckoutError("Coupon terms changed. Review a fresh checkout quote.");
    return saved;
  }
  const shared=input.target.startsWith("menus:");
  if(input.groupedDelivery&&input.food.length!==1)throw new CheckoutError("A grouped delivery must have one fulfilment date and time.");
  const policy = shared||flat!==undefined?DEFAULT_DISPATCH:await loadDispatchPolicy();
  const food = input.food.map(round);
  const firstDeliveryFree=flat===undefined&&!includedDelivery(food[0],input.included?.[0])&&await tx.order.count({where:{customerId,status:{notIn:["CANCELLED","FAILED"]}}})===0;

  const normalDelivery = flat!==undefined?food.map(()=>flat/100):shared?food.map((_,i)=>firstDeliveryFree&&i===0?0:distanceFare(input.distanceKm*1000)/2):food.map((_,index) => includedDelivery(food[index],input.included?.[index]) || firstDeliveryFree && index===0 ? 0 : deliveryQuote(input.distanceKm, policy));
  const subtotal = round(food.reduce((a, b) => a + b, 0));
  // One food subtotal per confirmed logical order, or the entire booked plan across distinct days.
  const mealPlan=shared&&!input.groupedDelivery&&food.length>=3;
  const deliveryValueSavings=normalDelivery.map(value=>deliveryValueDiscount({
    foodBasisPaise:Math.round(subtotal*100),customerDeliveryPaise:Math.round(value*100),mealPlan,
    groupingSurchargePaise:input.groupedDelivery?1000:0,
  }));
  const deliveryValueSavingsPaise=deliveryValueSavings.reduce((sum,s)=>sum+s.capSavingPaise+s.discountPaise,0);
  const delivery=deliveryValueSavings.map(s=>s.payableDeliveryPaise/100);
  const deliveryFee = round(delivery.reduce((a, b) => a + b, 0));
  const reward=coins?coinSavings((await coinAccount(tx,customerId)).total,delivery):null;
  if(reward&&!reward.discount) throw new CheckoutError("No coins or eligible delivery fees. Remove coins to continue.");
  const eligible = coins?null:await validateCoupon(tx, customerId, code, subtotal, deliveryFee);
  if(eligible&&eligible.discount<=0)throw new CheckoutError("This coupon does not reduce your total. Delivery may already be included.");
  const discount = reward?.discount ?? eligible?.discount ?? 0;
  const deliveryDiscount=Boolean(reward||eligible?.coupon.kind==="DELIVERY"||stageFor(eligible?.coupon.kind??""));
  const discounts = reward?.discounts ?? allocateDiscount(discount,deliveryDiscount?delivery:food);
  // Each scheduled order has one platform fee, even when delivery is waived.
  const platformFees = food.map(amount=>splitFood(amount).platformFeePaise/100);
  const platformFee = round(platformFees.reduce((sum,value)=>sum+value,0));
  const totals = food.map((amount, index) => round(amount + platformFees[index] + delivery[index] - discounts[index]));
  return { deliveryValueSavings,deliveryValueSavingsPaise,deliveryDiscount, ...(reward?{coinsUsed:Math.round(discount*100)}:{}), platformFee, platformFees, food, delivery, discounts, totals, subtotal, deliveryFee, discount, total: round(subtotal + platformFee + deliveryFee - discount), couponId: eligible?.coupon.id ?? null, couponCode: code, distanceKm: input.distanceKm, feeRule: { deliveryValuePricingVersion:DELIVERY_VALUE_PRICING_VERSION, ...(input.groupedDelivery?{groupedDeliveryPaise:1000}:{}), ...(flat!==undefined?{baseFee:flat/100,includedKm:0,perKm:0,maximumFee:flat/100,method:"KITCHEN_FLAT_V1",configuredFeePaise:flat,firstDeliveryFree:false}:shared?{baseFee:29,includedKm:5,perKm:0,maximumFee:distanceFare(input.distanceKm*1000),method:"SHARED_5KM_V1",firstDeliveryFree,included:false}:{ baseFee: policy.baseFee, includedKm: policy.includedKm, perKm: policy.perKm, maximumFee: policy.maximumFee, method: "STRAIGHT_LINE_DISTANCE", firstDeliveryFree,included:!!input.included?.length&&input.included.every(Boolean) }) } };
}

export function checkWalletQuote(pricing:CheckoutPricing,available:number,quoteId?:string){
  const applying=Math.min(available,pricing.total);
  if((quoteId && pricing.walletApplied!==applying)||(!quoteId&&(applying>0||pricing.coinsUsed)))throw new CheckoutError("Wallet balance changed. Review the updated total before confirming.");
}

export async function redeemCoupon(tx: Tx, customerId: string, pricing: CheckoutPricing, orderIds: string[]) {
  if (pricing.couponId) await tx.couponRedemption.create({ data: { couponId: pricing.couponId, customerId, amount: pricing.discount, orderIds } });
}

export async function previousCheckout<T = Record<string, unknown>>(tx: Tx, userId: string, quoteId: string | undefined, request: unknown) {
  if (!quoteId) return null;
  const receipt = await tx.checkoutReceipt.findUnique({ where: { id: `${userId}:${quoteId}` } });
  if (receipt && receipt.requestHash !== inputHash(request)) throw new CheckoutError("This quote was already used for another checkout.");
  return receipt?.response as T | null;
}

export async function saveCheckout(tx: Tx, userId: string, quoteId: string | undefined, request: unknown, response: unknown) {
  if (quoteId) await tx.checkoutReceipt.create({ data: { id: `${userId}:${quoteId}`, requestHash: inputHash(request), response: response as Prisma.InputJsonValue } });
}
