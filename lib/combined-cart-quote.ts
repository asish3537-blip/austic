import { z } from "zod";
import type { Prisma } from "@/app/generated/prisma/client";
import { combinedCartSelectionSchema, resolveCombinedCartSelections } from "./combined-cart-catalog";
import { combinedCartPricing } from "./combined-cart-pricing";
import { CheckoutError, inputHash, validateCoupon } from "./checkout-pricing";
import { DEFAULT_DISPATCH } from "./dispatch-rules";
import { stageFor } from "./delivery-promos";
import { coinAccount } from "./coin-account";
import { coinSavings } from "./customer-coins";
import { checkoutFunds } from "./pilot-wallet";
import { lockWallet } from "./marketplace-rules";

type Tx = Prisma.TransactionClient;
const version = "COMBINED_CART_QUOTE_V1";
const ttlMs = 5 * 60_000;
const inputSchema = z.object({
  selections: combinedCartSelectionSchema,
  couponCode: z.string().max(80).optional().default(""),
  skipWallet: z.boolean().optional().default(false),
}).strict();

function normalize(input: unknown) {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) throw new CheckoutError("Review your cart selections.");
  return {
    selections: parsed.data.selections.map(s => s.kind === "plan" ? {...s, menuIds: [...s.menuIds].sort()} : s)
      .sort((a,b) => JSON.stringify(a).localeCompare(JSON.stringify(b))),
    couponCode: parsed.data.couponCode.trim().toUpperCase(),
    skipWallet: parsed.data.skipWallet,
  };
}

async function resolveQuote(tx: Tx, customerId: string, raw: unknown, now: Date) {
  const input = normalize(raw);
  if (!Number.isFinite(now.getTime())) throw new CheckoutError("Invalid checkout time.");
  // Same per-customer lock as the existing wallet/checkout routes.
  await lockWallet(tx, customerId);
  const resolved = await resolveCombinedCartSelections(tx, customerId, input.selections, now);
  const earlier = await tx.order.count({where:{customerId,status:{notIn:["CANCELLED","FAILED"]}}});
  const row = await tx.dispatchPolicy.findUnique({where:{id:"pilot"}});
  const dispatch = row ? { ...row, baseFee:Number(row.baseFee), includedKm:Number(row.includedKm), perKm:Number(row.perKm), maximumFee:Number(row.maximumFee) } : DEFAULT_DISPATCH;
  const lines = resolved.rows.map(r => r.line);
  const options = {firstOrderEligible:earlier===0, dispatch, skipWallet:input.skipWallet};
  const before = combinedCartPricing(lines, options);
  let discount: {basis:"food"|"delivery";paise:number}|undefined;
  let couponId: string|null = null;
  let coinsUsed = 0;
  if (input.couponCode === "PAUSTIK:COINS") {
    const reward = coinSavings((await coinAccount(tx,customerId)).total, before.groups.map(g => g.deliveryPaise/100));
    coinsUsed = Math.round(reward.discount*100);
    if (!coinsUsed) throw new CheckoutError("No coins or eligible delivery fees. Remove coins to continue.");
    discount = {basis:"delivery",paise:coinsUsed};
  } else {
    const eligible = await validateCoupon(tx,customerId,input.couponCode,before.subtotalPaise/100,before.deliveryPaise/100);
    if (eligible) {
      if (eligible.discount<=0) throw new CheckoutError("This coupon does not reduce your total.");
      couponId = eligible.coupon.id;
      discount = {basis:eligible.coupon.kind==="DELIVERY"||stageFor(eligible.coupon.kind)?"delivery":"food",paise:Math.round(eligible.discount*100)};
    }
  }
  const funds = await checkoutFunds(tx,customerId);
  const pricing = combinedCartPricing(lines,{...options,discount,availableCreditPaise:Math.round(funds.available*100)});
  const snapshot = {version, fingerprint:resolved.fingerprint, couponId, coinsUsed, walletReview:funds.review, pricing};
  return {input, resolved, snapshot};
}

/**
 * Internal, unexposed quote foundation. Does not reserve capacity, redeem a
 * coupon, debit a wallet, create an order, or contact a payment provider.
 * Requires caller-owned SERIALIZABLE database transaction for eventual checkout.
 */
export async function createCombinedCartQuote(tx: Tx, customerId: string, raw: unknown, now = new Date()) {
  const {input,snapshot} = await resolveQuote(tx,customerId,raw,now);
  const quote = await tx.checkoutQuote.create({data:{
    customerId, inputHash:inputHash([version,input]), payload:snapshot, expiresAt:new Date(now.getTime()+ttlMs),
  }});
  return {quoteId:quote.id, expiresAt:quote.expiresAt, ...snapshot};
}

/**
 * Revalidate everything, including the exact current total and allocation.
 * This is NOT confirmation; caller must perform stock/request reservation and
 * all order/funding writes in the same SERIALIZABLE transaction, with locks.
 */
export async function verifyCombinedCartQuote(tx: Tx, customerId: string, quoteId: string, raw: unknown, now = new Date()) {
  const input = normalize(raw);
  if (!Number.isFinite(now.getTime())||!z.string().uuid().safeParse(quoteId).success) throw new CheckoutError("Invalid checkout quote.");
  // Serialize with any future confirm/receipt writer, even with skipWallet.
  await lockWallet(tx,customerId);
  const quote = await tx.checkoutQuote.findUnique({where:{id:quoteId}});
  if (!quote || quote.customerId!==customerId || quote.expiresAt<=now || quote.inputHash!==inputHash([version,input])) {
    throw new CheckoutError("Your cart quote changed or expired. Review the total again.");
  }
  const payload = quote.payload as {version?:unknown; fingerprint?:unknown; couponId?:unknown; coinsUsed?:unknown; walletReview?:unknown; pricing?:unknown}|null;
  if (!payload||payload.version!==version) throw new CheckoutError("This is not a combined-cart quote.");
  // JSONB may reorder object keys. Compare a canonical hash, not insertion order.
  const {snapshot,resolved} = await resolveQuote(tx,customerId,input,now);
  if (canonical(payload)!==canonical(snapshot)) throw new CheckoutError("Your cart, price or available funds changed. Review a fresh quote.");
  return {snapshot,resolved};
}

function canonical(value: unknown): string {
  if (Array.isArray(value)) return "["+value.map(canonical).join(",")+"]";
  if (value!==null&&typeof value==="object") {
    const obj=value as Record<string,unknown>;
    return "{"+Object.keys(obj).sort().map(k=>JSON.stringify(k)+":"+canonical(obj[k])).join(",")+"}";
  }
  return JSON.stringify(value);
}
