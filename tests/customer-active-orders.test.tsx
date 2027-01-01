import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {renderToStaticMarkup} from "react-dom/server";
import {CustomerActiveOrder} from "../components/customer-active-order";
import {translated} from "../lib/ui-translations";

const sample = {id:"85c2ed13-6f75-4d95-9deb-28164a9b1869",status:"READY_FOR_PICKUP",kitchenName:"Sonali home cuisine",scheduledFor:"2026-12-22T07:00:00.000Z",items:[{mealName:"Chicken meal combo",quantity:1}],productOrder:false,paymentDue:false};

test("ready order tile shows the actual status, kitchen, meal and scheduled time with direct tracking",()=>{
  const html=renderToStaticMarkup(<CustomerActiveOrder {...sample}/>);
  assert.match(html,/data-stage="ready"/);
  assert.match(html,/Ready for pickup/);
  assert.match(html,/Sonali home cuisine/);
  assert.match(html,/1 × Chicken meal combo/);
  assert.match(html,/Scheduled delivery/);
  assert.match(html,/12:30\s*pm IST/i);
  assert.match(html,/href="\/order-updates\/85c2ed13-6f75-4d95-9deb-28164a9b1869"/);
  assert.match(html,/Track order/);
  assert.match(html,/Order notes/);
  assert.match(html,/Delivery contacts/);
  assert.match(html,/aria-expanded="false"/);
  assert.doesNotMatch(html,/Hello|<textarea|tel:/);
});

test("scheduled, product, and payment-due tiles retain correct labels and routes",()=>{
  const html=renderToStaticMarkup(<CustomerActiveOrder {...sample} status="CONFIRMED" productOrder paymentDue/>);
  assert.match(html,/data-stage="scheduled"/);
  assert.match(html,/Confirmed/);
  assert.match(html,/Pay &amp; track/);
  assert.match(html,/href="\/customer\/purchases#order-85c2ed13-6f75-4d95-9deb-28164a9b1869"/);
  const placed=renderToStaticMarkup(<CustomerActiveOrder {...sample} status="ORDER_PLACED"/>);
  assert.match(placed,/Order placed/);
  assert.match(placed,/Order notes/);
  assert.doesNotMatch(placed,/Delivery contacts/);
  assert.notEqual(translated("Assigned to kitchen","hi"),"Assigned to kitchen");
  assert.notEqual(translated("Assigned to kitchen","or"),"Assigned to kitchen");
});

test("dashboard-specific order style overrides nested glass surfaces, flexes secondary controls, and respects reduced transparency",()=>{
  const css=readFileSync("app/customer-active-orders.css","utf8");
  const layout=readFileSync("app/layout.tsx","utf8");
  const dashboard=readFileSync("app/(protected)/customer/dashboard/page.tsx","utf8");
  assert.ok(layout.indexOf("./customer-active-orders.css")>layout.indexOf("./paustik-shared-glass.css"));
  assert.doesNotMatch(dashboard,/<CustomerActiveOrder/);
  assert.match(dashboard,/<OfferHero/);
  assert.match(css,/\.customer-discovery-home \.customer-order-status \{[\s\S]*?background:transparent !important/);
  assert.match(css,/data-stage="ready"/);
  assert.match(css,/\.order-notes\[open\]/);
  assert.match(css,/min-height:44px/);
  assert.match(css,/prefers-reduced-transparency:reduce/);
});
