import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { AppRouterContext, type AppRouterInstance } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { groupPlanMenus, planTotals, selectedPlanMenus, togglePlanMenu, type PlanMenu } from "../lib/customer-plan-selection";
import { registerHooks } from "node:module";
// Next.js bundles CSS imports; the Node SSR smoke test does not need styles.
const cssHook=registerHooks({load(url,context,nextLoad){
  return url.endsWith(".css")?{format:"module",source:"export default {}",shortCircuit:true}:nextLoad(url,context);
}});
const {KitchenDiscovery}=await import("../components/kitchen-discovery");
const {KitchenMenu}=await import("../components/kitchen-menu");
const {WeeklyPlanPicker}=await import("../components/weekly-plan-picker");
cssHook.deregister();

const menus: PlanMenu[] = [
  { menuId: "mon-veg", name: "Dalma", serviceDate: "2026-10-19", price: 69, servings: 4 },
  { menuId: "mon-egg", name: "Egg curry", serviceDate: "2026-10-19", price: 79, servings: 2 },
  { menuId: "tue-cheese", name: "Cheese meal", serviceDate: "2026-10-20", price: 89, servings: 4 },
  { menuId: "wed-chicken", name: "Chicken meal", serviceDate: "2026-10-21", price: 99, servings: 4 },
];
const mockRouter: AppRouterInstance = { back() {}, forward() {}, refresh() {}, push() {}, replace() {}, prefetch() {}, bfcacheId: "kitchen-journey-test" };

test("menu groups preserve alternatives and sort delivery dates", () => {
  const result = groupPlanMenus([...menus].reverse());
  assert.deepEqual(result.map(([day]) => day), ["2026-10-19", "2026-10-20", "2026-10-21"]);
  assert.equal(result[0]![1].length, 2);
});

test("choosing another meal replaces the same day's meal; choosing it again clears that day", () => {
  const selected = togglePlanMenu(menus, ["mon-veg", "tue-cheese"], menus[1]!);
  assert.deepEqual(selected, ["tue-cheese", "mon-egg"]);
  assert.deepEqual(togglePlanMenu(menus, selected, menus[1]!), ["tue-cheese"]);
});

test("selection excludes missing, repeated-day and insufficient-stock menu choices", () => {
  assert.deepEqual(selectedPlanMenus(menus, ["missing", "mon-veg", "mon-egg", "tue-cheese"], 3).map((meal) => meal.menuId), ["mon-veg", "tue-cheese"]);
  assert.equal(selectedPlanMenus(menus, ["mon-egg"], 3).length, 0);
});

test("a subscription never selects more than seven days", () => {
  const days = Array.from({ length: 8 }, (_, index) => ({ ...menus[0]!, menuId: "day-" + index, serviceDate: `2026-10-${19 + index}` }));
  const selected = days.slice(0, 7).map((meal) => meal.menuId);
  assert.deepEqual(togglePlanMenu(days, selected, days[7]!), selected);
  assert.equal(selectedPlanMenus(days, days.map((meal) => meal.menuId), 1).length, 7);
});

test("totals multiply servings and charge delivery once per selected day", () => {
  const choices = selectedPlanMenus(menus, ["mon-veg", "tue-cheese", "wed-chicken"], 2);
  assert.deepEqual(planTotals(choices, 2), { meals: 514, delivery: 90, total: 604 });
  assert.deepEqual(planTotals([], 2), { meals: 0, delivery: 0, total: 0 });
});

test("discovery starts with kitchens and keeps sample content separate", () => {
  const sample = { id: "sample", name: "Practice Kitchen", motherName: "Sample", locality: "Patia", city: "Bhubaneswar", cuisine: "Odia", rating: 0, distanceKm: 2, marketplaceRadiusKm: 8, meals: [] };
  const html = renderToStaticMarkup(<KitchenDiscovery kitchens={[]} sampleKitchens={[sample]} hasDeliveryPin={false} deliveryArea="Patia, Bhubaneswar" available />);
  assert.match(html, /Explore mother-led kitchens/);
  assert.doesNotMatch(html, /aria-label="Kitchen view"|Search kitchens or meals/);
  assert.match(html, /No published meals in this area yet/);
  assert.match(html, /<section class="pk-practice"><h3>Practice kitchens<\/h3>/);
  assert.match(html, /No orders are created/);
  assert.doesNotMatch(html, /Reserve .*meal days/);
});

test("one-time meal cards expose details and keep sample orders disabled", () => {
  const meals = [{ id: "sample-dal", name: "Dalma comfort meal", category: "VEGETARIAN", tier: "BASE", components: ["Rice", "Dalma", "Greens"], price: 69, serviceDate: "2026-10-19", deliveryTime: "12:30", servings: 8 }];
  const html = renderToStaticMarkup(<KitchenMenu meals={meals} sample canOrder={false} kitchenId="kitchen-test" kitchenName="Test kitchen" />);
  assert.match(html, /Dalma comfort meal/);
  assert.match(html, /aria-haspopup="dialog"[^>]*>/);
  assert.match(html, /<dialog[^>]+class="catalog-detail-dialog"/);
  assert.match(html, /Sample availability/);
  assert.doesNotMatch(html, /Order one meal|Add to cart/);
});

test("meal details are accessible without a delivery pin and show the available stock", () => {
  const meal = { id:"dinner", menuId:"menu-15", name:"Paneer Roti Combo", category:"VEGETARIAN", tier:"BASE", components:["Paneer","Roti"], price:89, serviceDate:"2026-12-15", deliveryTime:"20:30", servings:10 };
  const card = (servings:number)=>renderToStaticMarkup(<KitchenMenu meals={[{...meal,servings}]} sample={false} canOrder={false} kitchenId="kitchen-test" kitchenName="Test kitchen"/>);
  assert.match(card(10), /aria-haspopup="dialog"/);
  assert.match(card(10), /10 servings left/);
  assert.doesNotMatch(card(10), /Check delivery address to order/);
  assert.match(card(0), /Sold out/);
});

test("an available kitchen card opens its own menu without expanding dishes in discovery", () => {
  const kitchen = { id: "kitchen-one", name: "Ananya’s Kitchen", motherName: "Ananya", locality: "Patia", city: "Bhubaneswar", cuisine: "Odia", rating: 4.9, distanceKm: 2, marketplaceRadiusKm: 8, meals: [{ id: "dalma", menuId: "menu-one", name: "Dalma comfort meal", category: "VEGETARIAN", tier: "BASE", components: ["Rice", "Dalma", "Greens"], price: 69, serviceDate: "2026-10-19", deliveryTime: "12:30", servings: 4 }] };
  const html = renderToStaticMarkup(<AppRouterContext.Provider value={mockRouter}><KitchenDiscovery kitchens={[kitchen]} sampleKitchens={[]} hasDeliveryPin deliveryArea="Patia, Bhubaneswar" available /></AppRouterContext.Provider>);
  assert.match(html, /href="\/customer\/kitchens\/kitchen-one\?mode=subscription#kitchen-subscription"/);
  assert.match(html, /Choose plan/);
  assert.match(html, /2 km/);
  assert.match(html, /Dalma comfort meal/);
  assert.doesNotMatch(html, /catalog-detail-dialog|Add to cart/);
  assert.doesNotMatch(html, /Order meal/);
});

test("subscription preview is explicit and cannot submit a live reservation", () => {
  const html = renderToStaticMarkup(<AppRouterContext.Provider value={mockRouter}><WeeklyPlanPicker menus={menus} kitchenName="Sample kitchen" preview /></AppRouterContext.Provider>);
  assert.match(html, /Preview total only/);
  assert.doesNotMatch(html,/class="button pk-subscribe"|Pay securely/);
  assert.match(html, /Choose a 3, 5 or 7-day plan, or select dates yourself\./);
  assert.match(html, /<button type="button" aria-pressed="false">3 days<\/button>/);
  assert.match(html, /<button type="button" aria-pressed="false" disabled="">5 days<\/button>/);
  assert.match(html, /<button type="button" aria-pressed="false" disabled="">7 days<\/button>/);
  assert.match(html,/disabled=""[^>]*>Next: choose meals/);
});

test("real subscription prompts for a delivery pin before reserving", () => {
  const html = renderToStaticMarkup(<AppRouterContext.Provider value={mockRouter}><WeeklyPlanPicker menus={menus} kitchenName="Kitchen" canReserve={false} /></AppRouterContext.Provider>);
  assert.match(html, /Set your delivery pin to confirm delivery before reserving/);
  assert.match(html, /disabled=""[^>]*>Next: choose meals/);
});

test("unserved location has a clear Settings action, distinct from an empty menu", () => {
  const html = renderToStaticMarkup(<KitchenDiscovery kitchens={[]} sampleKitchens={[]} hasDeliveryPin deliveryArea="Example area" areaOperational={false} available />);
  assert.match(html, /Delivery is not operational at this location yet/);
  assert.match(html, /href="\/account\/settings#delivery-address"/);
});
