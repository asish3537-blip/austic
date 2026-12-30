import { DEFAULT_DISPATCH, deliveryQuote, MAX_BATCH_MEALS, type DispatchSettings } from "./dispatch-rules";
import { distanceFare } from "./delivery-fares";
import { splitFood } from "./settlement";
import { validKitchenFee } from "./kitchen-delivery-policy";
import { mealDeliveryDisplay } from "./meal-delivery-display";

// Only construct these lines from fresh server-owned catalogue, address, and slot
// records, never from the cart's cached prices, names, or claimed kitchen IDs.
export type ResolvedCartLine = {
  key: string;
  kind: "meal" | "product";
  kitchenId: string;
  addressId: string;
  scheduledFor: Date;
  quantity: number;
  unitFoodPaise: number;
  distanceMeters: number;
  configuredDeliveryPaise: number | null;
  includesDelivery?: boolean;
};
type Group = {
  key: string;
  kitchenId: string;
  addressId: string;
  scheduledFor: string;
  lines: ResolvedCartLine[];
  distanceMeters: number;
  configuredDeliveryPaise: number | null;
};
function money(n: number, positive = false) {
  if (!Number.isSafeInteger(n) || n < (positive ? 1 : 0)) throw new Error("Invalid amount in paise.");
  return n;
}
function sum(values: number[]) {
  return values.reduce((a, b) => money(a + money(b)), 0);
}
export function groupCartDeliveries(lines: readonly ResolvedCartLine[]) {
  if (!lines.length || lines.length > 50) throw new Error("Choose between one and 50 cart lines.");
  const seen = new Set<string>();
  const groups = new Map<string, Group>();
  for (const line of lines) {
    if (!line.key || !line.kitchenId || !line.addressId || seen.has(line.key)) throw new Error("Missing or duplicate cart line.");
    seen.add(line.key);
    if (line.kind !== "meal" && line.kind !== "product") throw new Error("Unsupported cart line.");
    if (!Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > (line.kind === "meal" ? MAX_BATCH_MEALS : 100)) throw new Error("Invalid quantity.");
    money(line.unitFoodPaise, true);
    if (line.unitFoodPaise > 10_000_000) throw new Error("Invalid catalogue price.");
    money(line.unitFoodPaise * line.quantity, true);
    if (!(line.scheduledFor instanceof Date) || !Number.isFinite(line.scheduledFor.getTime())) throw new Error("Choose an exact delivery slot.");
    if (!Number.isFinite(line.distanceMeters) || line.distanceMeters < 0 || !validKitchenFee(line.configuredDeliveryPaise)) throw new Error("Invalid delivery settings.");
    const scheduledFor = line.scheduledFor.toISOString();
    const key = JSON.stringify([line.kitchenId, line.addressId, scheduledFor]);
    const current = groups.get(key);
    if (current) {
      if (current.distanceMeters !== line.distanceMeters || current.configuredDeliveryPaise !== line.configuredDeliveryPaise) throw new Error("Delivery settings changed. Review your cart again.");
      current.lines.push(line);
    } else groups.set(key, { key, kitchenId: line.kitchenId, addressId: line.addressId, scheduledFor, distanceMeters: line.distanceMeters, configuredDeliveryPaise: line.configuredDeliveryPaise, lines: [line] });
  }
  const sorted = [...groups.values()].sort((a,b) => a.scheduledFor.localeCompare(b.scheduledFor) || a.key.localeCompare(b.key));
  for (const group of sorted) {
    group.lines.sort((a,b) => a.key.localeCompare(b.key));
    // A mixed group must fit the local meal capacity; product-only carrying
    // eligibility still needs a dedicated-delivery check at confirmation.
    if (group.lines.some(line => line.kind === "meal") && group.lines.reduce((n, line) => n + line.quantity, 0) > MAX_BATCH_MEALS) throw new Error("Choose fewer units or request a bulk delivery.");
  }
  return sorted;
}

// Allocate discounts/credit exactly, proportionally, and without ever assigning
// money to a group whose eligible basis is zero. Largest-remainder allocation
// uses BigInt internally so amount*basis cannot lose an integer paisa.
function proportionalPaise(amount: number, bases: readonly number[], cap: boolean) {
  money(amount);
  const total = sum([...bases]);
  if ((cap && amount > total) || (total === 0 && amount > 0)) throw new Error("Allocation exceeds eligible value.");
  if (total === 0) return bases.map(() => 0);
  const allocations = bases.map((basis,index) => {
    const product = BigInt(amount) * BigInt(basis);
    return { index, value: Number(product / BigInt(total)), remainder: product % BigInt(total) };
  });
  let remaining = amount - sum(allocations.map(row => row.value));
  for (const row of [...allocations].sort((a,b) => a.remainder === b.remainder ? a.index - b.index : a.remainder > b.remainder ? -1 : 1)) {
    if (!remaining) break;
    if (bases[row.index] && (!cap || row.value < bases[row.index])) { row.value++; remaining--; }
  }
  if (remaining !== 0) throw new Error("Unbalanced allocation.");
  return allocations.map(row => row.value);
}
export function allocateCartPaise(amount: number, bases: readonly number[]) {
  return proportionalPaise(amount, bases, true);
}
type QuoteOptions = {
  // Server-calculated eligibility; do not accept this flag from the client.
  firstOrderEligible: boolean;
  dispatch?: DispatchSettings;
  discount?: { basis: "food" | "delivery"; paise: number };
  availableCreditPaise?: number;
  skipWallet?: boolean;
};

// Internal pricing foundation. Not a checkout or reservation: the future
// transactional commit must independently re-resolve lines, stock, coupon and
// wallet, record one order per group, then create one capture allocation.
export function combinedCartPricing(lines: readonly ResolvedCartLine[], options: QuoteOptions) {
  let firstOfferRemaining = options.firstOrderEligible;
  const groups = groupCartDeliveries(lines).map(group => {
    const foodPaise = sum(group.lines.map(line => line.unitFoodPaise * line.quantity));
    const meal = group.lines.some(line => line.kind === "meal");
    const allIncluded = group.lines.every(line => line.includesDelivery === true);
    const included = allIncluded || foodPaise >= 20000;
    const firstDeliveryFree = group.configuredDeliveryPaise === null && firstOfferRemaining && !included;
    if (firstDeliveryFree) firstOfferRemaining = false;
    // Mixed groups use the existing shared meal fare, not an extra product fare.
    const deliveryPaise = money(group.configuredDeliveryPaise ?? (firstDeliveryFree ? 0 : meal ? distanceFare(group.distanceMeters) * 50 : included ? 0 : Math.round(deliveryQuote(group.distanceMeters/1000, options.dispatch ?? DEFAULT_DISPATCH) * 100)));
    const platformPaise = money(splitFood(foodPaise / 100).platformFeePaise);
    // Apply PR #151's rounded display once per actual delivery group. The
    // authoritative fare, settlement and payable total remain untouched.
    const display = mealDeliveryDisplay([foodPaise / 100], [deliveryPaise / 100]);
    const includedDeliveryPaise = money(Math.round(display.includedDelivery * 100));
    const itemizedDeliveryPaise = money(Math.round(display.itemizedDelivery * 100));
    const totalBeforeDiscountPaise = sum([foodPaise, deliveryPaise, platformPaise]);
    // Distribute the included part proportionally across displayed line totals;
    // don't replicate it per item or quantity.
    const lineIncluded = proportionalPaise(includedDeliveryPaise, group.lines.map(line => line.unitFoodPaise * line.quantity), false);
    return {
      key: group.key, kitchenId: group.kitchenId, addressId: group.addressId, scheduledFor: group.scheduledFor,
      kind: meal ? group.lines.every(line => line.kind === "meal") ? "meal" as const : "mixed" as const : "product" as const,
      firstDeliveryFree, foodPaise, deliveryPaise, includedDeliveryPaise, itemizedDeliveryPaise,
      menuPaise: sum([foodPaise, includedDeliveryPaise]), platformPaise, totalBeforeDiscountPaise,
      items: group.lines.map((line, i) => ({ key: line.key, quantity: line.quantity, foodPaise: line.unitFoodPaise*line.quantity, includedDeliveryPaise: lineIncluded[i], menuPaise: sum([line.unitFoodPaise*line.quantity,lineIncluded[i]]) })),
    };
  });
  const discount = options.discount;
  const discounts = allocateCartPaise(discount?.paise ?? 0, groups.map(g => discount?.basis === "delivery" ? g.deliveryPaise : g.foodPaise));
  const totals = groups.map((g,i) => g.totalBeforeDiscountPaise - discounts[i]);
  const totalPaise = sum(totals);
  const credit = money(options.availableCreditPaise ?? 0);
  const walletAppliedPaise = options.skipWallet ? 0 : Math.min(credit, totalPaise);
  const credits = allocateCartPaise(walletAppliedPaise, totals);
  const subtotalPaise = sum(groups.map(g => g.foodPaise));
  const deliveryPaise = sum(groups.map(g => g.deliveryPaise));
  const includedDeliveryPaise = sum(groups.map(g => g.includedDeliveryPaise));
  const itemizedDeliveryPaise = sum(groups.map(g => g.itemizedDeliveryPaise));
  return {
    groups: groups.map((g,i) => ({...g, discountPaise: discounts[i], totalPaise: totals[i], walletAppliedPaise: credits[i], amountDuePaise: totals[i]-credits[i]})),
    subtotalPaise, deliveryPaise, includedDeliveryPaise, itemizedDeliveryPaise, menuPaise: sum([subtotalPaise, includedDeliveryPaise]),
    platformPaise: sum(groups.map(g => g.platformPaise)), discountPaise: discount?.paise ?? 0,
    totalPaise, walletAppliedPaise, amountDuePaise: totalPaise-walletAppliedPaise,
  };
}
