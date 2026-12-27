import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
test("order overview leads with meals instead of reference, keeps all order actions and avoids extra wrapper disclosure",()=>{
 const history=readFileSync("components/customer-order-history.tsx","utf8");
 const meal=history.indexOf('className="customer-order-meal-title"'),reference=history.indexOf('className="customer-order-reference"');
 assert.ok(meal>=0 && reference>meal);
 assert.match(history,/<b>\{money\(Number\(order.totalAmount\), order.currency\)\}<\/b>/);
 assert.match(history,/initiallyOpen=\{\["CONFIRMED","PREPARING","READY_FOR_PICKUP","DELIVERY_ASSIGNED","OUT_FOR_DELIVERY"\]\.includes\(order.status\)\} hideReference/);
 assert.match(history,/<small className="customer-order-reference"><UiText text="Order reference"\/>/);
 for(const name of ["CancelOrderButton","RazorpayPayment","CustomerDeliveryTracking","OrderFeedback","OrderActions","OrderCalls"])assert.ok(history.includes("<"+name));
 assert.doesNotMatch(history,/<details className="order-more"/);
 assert.ok(history.indexOf("{activityPanel}")<history.indexOf("<CustomerPaySummary/>"));
});
test("header search points to the actual advanced filter drawer",()=>{
 const controls=readFileSync("components/workspace-controls.tsx","utf8");
 assert.match(controls,/href="\/customer\/dashboard#menu-more-filters"/);
 const home=readFileSync("components/customer-menu-home.tsx","utf8");
 assert.match(home,/id="menu-more-filters"/);assert.match(home,/menu-first-more/);
});

test("confirmed map uses the authorized customer's saved dropoff even before rider consent",()=>{
 const api=readFileSync("app/api/marketplace/live-route/route.ts","utf8");
 const route=readFileSync("components/delivery-live-route.tsx","utf8");
 assert.match(api,/customerId:user.id/);
 assert.match(api,/destination:audience==="CUSTOMER"&&\["CONFIRMED","PREPARING","READY_FOR_PICKUP","DELIVERY_ASSIGNED","OUT_FOR_DELIVERY"\]/);
 assert.match(api,/map = liveDeliveryLeg/);
 assert.match(route,/key="destination-only" rider=\{null\} dropoff=\{data.destination\}/);
});
