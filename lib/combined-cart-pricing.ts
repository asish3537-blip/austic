import { allocateDiscount, deliveryQuote, DEFAULT_DISPATCH, MAX_BATCH_MEALS, type DispatchSettings } from "./dispatch-rules";
import { mealCustomerFarePaise } from "./delivery-fares";
import { splitFood } from "./settlement";
import { validKitchenFee } from "./kitchen-delivery-policy";
import { includedDelivery } from "./menu-price";
import { deliveryValueDiscount } from "./delivery-value-discount";

// Only construct these lines from fresh server-owned catalogue, address, and slot
// records, never from the cart's cached prices, names, or claimed kitchen IDs.
export type ResolvedCartLine = {
  key: string;
  kind: "meal" | "product";
  planId?: string;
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

// Server-only candidate. Price published meal lines after resolving stock,
// eligibility, distance and exact IST delivery slots inside the transaction.
export function quoteMealRequest(lines: readonly ResolvedCartLine[], options: {
  firstOrderEligible: boolean;
  discount?: {basis:"delivery"|"food";paise:number};
  availableCreditPaise?: number;
  dispatchPolicy?: DispatchSettings;
}) {
  const trips=groupCartDeliveries(lines);
  const food=trips.map(g=>sum(g.lines.map(l=>l.quantity*l.unitFoodPaise)));
  const subtotalPaise=sum(food);
  const platformPaise=splitFood(subtotalPaise/100).platformFeePaise;
  const fees=allocateDiscount(platformPaise/100,food.map(n=>n/100)).map(n=>Math.round(n*100));
  if(sum(fees)!==platformPaise) throw Error("Fee allocation mismatch");
  const fares=trips.map((g,i)=>{
    const grouped=g.lines.length>1;
    const hasMeal=g.lines.some(l=>l.kind==="meal");
    const mealPlan=hasMeal&&(grouped||g.lines.some(l=>Boolean(l.planId)));
    if(!hasMeal){
      const flat=g.configuredDeliveryPaise;
      const included=includedDelivery(food[i]/100);
      const free=i===0&&options.firstOrderEligible&&flat===null&&!included;
      const base=flat??(free||included?0:Math.round(deliveryQuote(g.distanceMeters/1000,options.dispatchPolicy??DEFAULT_DISPATCH)*100));
      return deliveryValueDiscount({foodBasisPaise:subtotalPaise,customerDeliveryPaise:base,mealPlan:false,groupingSurchargePaise:grouped?1000:0});
    }
    const band=mealCustomerFarePaise(g.distanceMeters);
    const cap=mealPlan?Math.min(2900,band):band;
    const flat=g.configuredDeliveryPaise;
    const free=i===0 && options.firstOrderEligible && flat===null &&
      !includedDelivery(food[i]/100,g.lines.every(l=>l.includesDelivery===true));
    const base=flat===null?cap:Math.min(flat,Math.max(2900,cap));
    return deliveryValueDiscount({foodBasisPaise:subtotalPaise,customerDeliveryPaise:free?0:base,
      mealPlan,customerCapPaise:cap,groupingSurchargePaise:grouped?1000:0});
  });
  const delivery=fares.map(f=>f.payableDeliveryPaise);
  const discountPaise=options.discount?.paise??0;
  const discounts=allocateCartPaise(discountPaise,options.discount?.basis==="delivery"?delivery:food);
  const totals=food.map((n,i)=>money(n+fees[i]+delivery[i]-discounts[i]));
  const totalPaise=sum(totals);
  const walletAppliedPaise=Math.min(totalPaise,money(options.availableCreditPaise??0));
  const wallet=allocateCartPaise(walletAppliedPaise,totals);
  const groups=trips.map((g,i)=>({...g,foodPaise:food[i],platformPaise:fees[i],deliveryPaise:delivery[i],
    fare:fares[i],discountPaise:discounts[i],totalPaise:totals[i],walletAppliedPaise:wallet[i],
    amountDuePaise:totals[i]-wallet[i]}));
  return {groups,subtotalPaise,platformPaise,deliveryPaise:sum(delivery),discountPaise,totalPaise,
    walletAppliedPaise,amountDuePaise:totalPaise-walletAppliedPaise};
}
