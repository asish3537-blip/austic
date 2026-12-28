import { test } from "node:test";
import assert from "node:assert/strict";
import { allocateCartPaise, combinedCartPricing, groupCartDeliveries, type ResolvedCartLine } from "../lib/combined-cart-pricing";

const line = (overrides: Partial<ResolvedCartLine> = {}): ResolvedCartLine => ({
  key:"meal-1",kind:"meal",kitchenId:"kitchen",addressId:"address",scheduledFor:new Date("2026-12-29T07:00:00Z"),quantity:1,unitFoodPaise:10000,distanceMeters:9000,configuredDeliveryPaise:null,...overrides,
});
const options = {firstOrderEligible:false};

test("same kitchen, address and exact slot groups meals and products; quantity does not multiply fees", () => {
  const quote = combinedCartPricing([line(),line({key:"product-1",kind:"product",quantity:2,unitFoodPaise:5000,scheduledFor:new Date("2026-12-29T12:30:00+05:30")})], options);
  assert.equal(quote.groups.length,1);
  assert.equal(quote.groups[0].kind,"mixed");
  assert.equal(quote.subtotalPaise,20000);
  assert.equal(quote.deliveryPaise,1950);
  assert.equal(quote.platformPaise,1200);
  assert.equal(quote.menuPaise,21000);
  assert.equal(quote.itemizedDeliveryPaise,950);
  assert.equal(quote.totalPaise,23150);
  assert.equal(quote.groups[0].items.reduce((s,x)=>s+x.menuPaise,0),quote.menuPaise);
});

test("different kitchen, address or exact minute creates separate delivery groups",()=>{
  const rows=[line(),line({key:"other-k",kitchenId:"k2"}),line({key:"other-a",addressId:"a2"}),line({key:"other-time",scheduledFor:new Date("2026-12-29T07:01:00Z")})];
  const quote=combinedCartPricing(rows,options);
  assert.equal(quote.groups.length,4);
  assert.equal(quote.deliveryPaise,7800);
  assert.equal(quote.platformPaise,2800);
  assert.equal(quote.totalPaise,50600);
  assert.deepEqual(combinedCartPricing([...rows].reverse(),options),quote);
});

test("configured fare stays unchanged; ₹100 + ₹30 + ₹7 = ₹115 + ₹15 + ₹7",()=>{
  const q=combinedCartPricing([line({configuredDeliveryPaise:3000})],options);
  assert.deepEqual([q.menuPaise,q.itemizedDeliveryPaise,q.platformPaise,q.totalPaise],[11500,1500,700,13700]);
});

test("rounded group price redistributes odd paise without inflating the fare across servings",()=>{
  const q=combinedCartPricing([line({quantity:2,unitFoodPaise:5000,configuredDeliveryPaise:2901})],options);
  assert.equal(q.menuPaise,11500);
  assert.equal(q.itemizedDeliveryPaise,1401);
  assert.equal(q.totalPaise,13601);
});

test("first delivery discount is claimed once across all eligible groups",()=>{
  const q=combinedCartPricing([line(),line({key:"second",addressId:"a2"})],{firstOrderEligible:true});
  assert.equal(q.groups.filter(g=>g.firstDeliveryFree).length,1);
  assert.equal(q.deliveryPaise,1950);
  assert.equal(combinedCartPricing([line({configuredDeliveryPaise:2900})],{firstOrderEligible:true}).deliveryPaise,2900);
});

test("a product-only group uses the existing product delivery rate and free delivery threshold",()=>{
  const q=combinedCartPricing([line({kind:"product",distanceMeters:2000}),line({key:"p2",kind:"product",distanceMeters:2000,unitFoodPaise:9999})],options);
  assert.equal(q.deliveryPaise,1400);
  assert.equal(combinedCartPricing([line({kind:"product",quantity:2})],options).deliveryPaise,0);
});

test("discount and wallet allocate once with exact funding and zero-basis protection",()=>{
  const q=combinedCartPricing([line({configuredDeliveryPaise:2901}),line({key:"second",addressId:"a2",configuredDeliveryPaise:0})],{...options,discount:{basis:"delivery",paise:1001},availableCreditPaise:4001});
  assert.equal(q.groups.find(g=>g.deliveryPaise===0)?.discountPaise,0);
  assert.equal(q.groups.reduce((s,g)=>s+g.discountPaise,0),1001);
  assert.equal(q.groups.reduce((s,g)=>s+g.walletAppliedPaise,0),4001);
  assert.equal(q.groups.reduce((s,g)=>s+g.amountDuePaise,0),q.totalPaise-4001);
  assert.deepEqual(allocateCartPaise(2,[1,1,1,0]),[1,1,0,0]);
  assert.throws(()=>allocateCartPaise(4,[1,1,1,0]),/exceeds/);
});

test("wallet can be skipped or cover the full total without negative balances",()=>{
  assert.equal(combinedCartPricing([line()],{...options,availableCreditPaise:100000}).amountDuePaise,0);
  assert.equal(combinedCartPricing([line()],{...options,availableCreditPaise:100000,skipWallet:true}).walletAppliedPaise,0);
});

test("reject duplicates, stale fee/distance, invalid date, quantity, and delivery settings",()=>{
  assert.throws(()=>groupCartDeliveries([line(),line()]),/duplicate/);
  assert.throws(()=>groupCartDeliveries([line(),line({key:"second",configuredDeliveryPaise:2900})]),/changed/);
  assert.throws(()=>groupCartDeliveries([line({scheduledFor:new Date(NaN)})]),/slot/);
  assert.throws(()=>groupCartDeliveries([line({quantity:6})]),/quantity/);
  assert.throws(()=>groupCartDeliveries([line({quantity:3}),line({kind:"product",key:"p",quantity:3})]),/bulk/);
  assert.throws(()=>groupCartDeliveries([line({unitFoodPaise:10.5})]),/paise/);
  assert.throws(()=>groupCartDeliveries([line({configuredDeliveryPaise:100})]),/settings/);
});

test("display allocation is proportional even when delivery exceeds food value",()=>{
  const q=combinedCartPricing([line({unitFoodPaise:100,configuredDeliveryPaise:3000}),line({key:"meal-2",unitFoodPaise:300,configuredDeliveryPaise:3000})], options);
  assert.deepEqual(q.groups[0].items.map(i=>i.includedDeliveryPaise),[375,1125]);
  assert.equal(q.menuPaise,1900);
  assert.equal(q.itemizedDeliveryPaise,1500);
});

test("PR #151 presentation applies once per delivery group, with unchanged payable",()=>{
  const rows=[line({unitFoodPaise:7500,configuredDeliveryPaise:2950}),line({key:"other",addressId:"a2",unitFoodPaise:7500,configuredDeliveryPaise:2850})];
  const q=combinedCartPricing(rows,options);
  assert.deepEqual(q.groups.map(g=>[g.menuPaise,g.itemizedDeliveryPaise]).sort((a,b)=>a[0]-b[0]),[[8900,1450],[9000,1450]]);
  assert.equal(q.menuPaise+q.itemizedDeliveryPaise,q.subtotalPaise+q.deliveryPaise);
  assert.equal(q.totalPaise,q.subtotalPaise+q.deliveryPaise+q.platformPaise);
  const free=combinedCartPricing([line({unitFoodPaise:8975,configuredDeliveryPaise:0})],options);
  assert.equal(free.menuPaise,8975);
  assert.equal(free.itemizedDeliveryPaise,0);
});
