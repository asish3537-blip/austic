import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {groupCustomerOrdersByDate,summarizeCustomerOrderMeals} from "../lib/customer-order-dates";
import {weeklyPlanSelectionState,togglePlanMenu,type PlanMenu} from "../lib/customer-plan-selection";

test("customer date groups use India scheduled-delivery dates and stable chronological order",()=>{
 const orders=[
  {id:"next",scheduledFor:new Date("2026-12-22T18:30:00Z")},
  {id:"later",scheduledFor:new Date("2026-12-22T18:29:00Z")},
  {id:"early",scheduledFor:new Date("2026-12-22T06:00:00Z")},
 ];
 assert.deepEqual(groupCustomerOrdersByDate(orders).map(([day,items])=>[day,items.map(i=>i.id)]),[["2026-12-22",["early","later"]],["2026-12-23",["next"]]]);
 assert.deepEqual(groupCustomerOrdersByDate(orders,"desc").map(([day,items])=>[day,items.map(i=>i.id)]),[["2026-12-23",["next"]],["2026-12-22",["later","early"]]]);
 assert.equal(orders[0].id,"next");
});

const menus:PlanMenu[]=Array.from({length:8},(_,i)=>({menuId:"meal"+i,serviceDate:"2026-12-"+(22+i),name:"Meal "+i,servings:3,price:100}));
const alternative={...menus[0],menuId:"alternative",servings:2};

test("subscription can proceed only with 3–7 available dates",()=>{
 const dates=menus.map(menu=>menu.serviceDate);
 assert.equal(weeklyPlanSelectionState(menus,dates.slice(0,2),[],1).readyDates,false);
 assert.equal(weeklyPlanSelectionState(menus,dates,[],1).readyDates,false);
 assert.equal(weeklyPlanSelectionState(menus,dates.slice(0,3),[],4).readyDates,false);
 assert.equal(weeklyPlanSelectionState(menus,[...dates.slice(0,2),"2099-01-01"],[],1).readyDates,false);
 assert.equal(weeklyPlanSelectionState(menus,dates.slice(0,3),[],1).readyDates,true);
});
test("subscription reviews only one valid, in-stock meal per chosen date",()=>{
 const dates=menus.slice(0,3).map(m=>m.serviceDate);
 const all=[...menus,alternative];
 const first=weeklyPlanSelectionState(all,dates,["meal0","alternative","meal1","meal7"],1);
 assert.deepEqual(first.remaining,[dates[2]]);
 assert.equal(first.readyReview,false);
 const changed=togglePlanMenu(all,["meal0","meal1","meal2"],alternative);
 assert.deepEqual(changed,["meal1","meal2","alternative"]);
 const complete=weeklyPlanSelectionState(all,dates,changed,1);
 assert.equal(complete.readyReview,true);
 assert.deepEqual(complete.chosen.map(m=>m.menuId),["alternative","meal1","meal2"]);
 assert.equal(weeklyPlanSelectionState(all,dates,changed,3).readyReview,false);
});
test("website highlights earning in hero and directly before ASAP, with real partner joining routes",()=>{
 const src=readFileSync("components/editorial-home.tsx","utf8");
 assert.match(src,/className="hero-earn-button" href="#earn-with-paustik"/);
 assert.ok(src.indexOf('id="earn-with-paustik"')<src.indexOf('id="asap-delivery"'));
 assert.match(src,/\/join\/mother/);
 assert.match(src,/\/join\/delivery/);
});
test("wizard does not request quotes until all meals are chosen and review is shown",()=>{
 const src=readFileSync("components/weekly-plan-picker.tsx","utf8");
 assert.match(src,/useCheckoutQuote\(!booking&&!preview&&step===2&&readyReview/);
 assert.match(src,/useAddressDeliveryAvailability\(!booking&&!preview&&step===2&&readyReview/);
 assert.match(src,/if\(busy\|\|reserved\.current\|\|step!==2\|\|preview/);
 assert.match(src,/\["Choose dates","Choose meals","Review & reserve"\]/);
});

test("dedicated checkout shows selected items and exact quoted bill before confirming",()=>{
 const cart=readFileSync("components/customer-cart-screen.tsx","utf8");
 const checkout=readFileSync("components/customer-checkout-screen.tsx","utf8");
 const review=readFileSync("components/checkout-review.tsx","utf8");
 assert.match(cart,/href=\{url\}/);
 assert.match(cart,/\/customer\/checkout\?items=/);
 assert.match(checkout,/CheckoutReview review=\{review\} compact foodSubtotal=\{cartSubtotal\(lines\)\}/);
 assert.match(checkout,/\/api\/checkout\/group/);
 assert.match(checkout,/CheckoutReview review=\{review\} compact foodSubtotal=/);
 assert.match(checkout,/review\.quote\?<OrderSwipe/);
 assert.match(checkout,/total=\{review\.quote\.total\}/);
 assert.match(checkout,/disabled=\{review\.savingEmails/);
 assert.match(checkout,/if\(!review\.quote\|\|submitting\.current\)return/);
 assert.match(checkout,/Review delivery and total/);
 assert.match(checkout,/Selected item/);
 assert.match(review,/\(review\.weekly \|\| compact\) && \(bill/);
 assert.doesNotMatch(review,/<CheckoutEmails/);
 assert.match(review,/Remaining payable/);
});

test("out-of-area stock is browse-only and checkout retains server restrictions",()=>{
 const meal=readFileSync("components/kitchen-menu.tsx","utf8");
 const product=readFileSync("components/food-marketplace.tsx","utf8");
 const quote=readFileSync("app/api/checkout/quote/route.ts","utf8");
 const checkout=readFileSync("components/customer-checkout-screen.tsx","utf8");
 const css=readFileSync("app/customer-home-responsive.css","utf8");
 assert.match(meal,/disabled=\{!cart\?\.ready\|\|meal\.servings<1/);
 assert.match(product,/const available=p\.stock>=p\.minQuantity;/);
 assert.match(meal,/if\(sample\|\|!meal.menuId\|\|!canOrder\)return null/);
 assert.match(product,/const canAdd=deliveryReady\|\|p.postcodeEligible===true/);
 assert.match(product,/disabled=\{!canAdd\|\|!available/);
 assert.match(product,/Delivery unavailable/);
 assert.match(quote,/DELIVERY_ADDRESS_UNAVAILABLE/);
 assert.match(checkout,/line\.kind==="meal"&&!delivery\?\.available/);
 assert.match(css,/\.workspace-orders-tab \{display:none!important/);
});

test("active and previous order date summaries use saved meals and quantities",()=>{
 assert.equal(summarizeCustomerOrderMeals([{items:[{mealName:"Chicken meal combo",quantity:1}]},{items:[{mealName:"Chicken meal combo",quantity:2},{mealName:"Dalma",quantity:1}]}]),"Chicken meal combo · 3× • Dalma · 1×");
 assert.equal(summarizeCustomerOrderMeals([]),"");
 const history=readFileSync("components/customer-order-history.tsx","utf8");
 assert.match(history,/mealSummary=\{summarizeCustomerOrderMeals\(records\)\}/);
 assert.match(history,/initialOpen=\{history&&i===0\}/);
 const css=readFileSync("app/customer-home-responsive.css","utf8");
 assert.match(css,/customer-date-chevron \{transform:rotate\(90deg\)/);
 assert.match(css,/customer-plan-list \{display:grid;gap:12px/);
});
