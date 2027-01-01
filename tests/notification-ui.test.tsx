import {test} from "node:test";
import assert from "node:assert/strict";
import {renderToStaticMarkup} from "react-dom/server";
import {NotificationFeedTabs} from "../components/notification-feed-tabs";
import {OrderUpdateCard} from "../components/order-update-card";

test("notification filters expose a single selected state and the new-update count",()=>{
 for(const view of ["latest","new"] as const){
  const html=renderToStaticMarkup(<NotificationFeedTabs view={view} newCount={3} onViewChange={()=>{}}/>);
  assert.match(html,/role="group"/);
  assert.equal((html.match(/aria-pressed="true"/g)||[]).length,1);
  assert.match(html,/All updates/);
  assert.match(html,/New updates/);
  assert.match(html,/class="notification-filter-count">3<\/b>/);
  assert.match(html,view==="latest"?/aria-pressed="true"><span class="notification-filter-label">All updates/:/aria-pressed="true"><span class="notification-filter-label">New updates/);
 }
});
const example={orderNumber:"PS-DEMO-001",status:"ORDER_PLACED",paymentStatus:"PENDING",scheduledFor:"2026-12-24T07:00:00.000Z",kitchenName:"Sample kitchen",total:"₹114.95",items:[{mealName:"Chicken meal combo",quantity:1}]};
test("order update retains the distinct order and payment states, details and target link",()=>{
 const html=renderToStaticMarkup(<OrderUpdateCard order={example} href="/customer/orders#order-demo" paymentAction={<button type="button">Pay securely</button>}/>);
 for(const value of ["PS-DEMO-001","order placed","pending","Sample kitchen","Chicken meal combo","₹114.95","Pay securely","View order"])assert.ok(html.includes(value),value);
 assert.match(html,/href="\/customer\/orders#order-demo"/);
 assert.match(html,/datetime="2026-12-24T07:00:00.000Z"/i);
 assert.match(html,/aria-labelledby="order-update-title"/);
 assert.match(html,/<h1 id="order-update-title">Chicken meal combo<\/h1>/);
 const delivered=renderToStaticMarkup(<OrderUpdateCard order={{...example,status:"DELIVERED",paymentStatus:"CAPTURED"}} href="/customer/orders?history=1"/>);
 assert.equal((delivered.match(/data-tone="success"/g)||[]).length,2);
 assert.ok(!delivered.includes("Pay securely"));
});
import {CustomerNotesEditor} from "../components/order-notes";
import {SlideAction} from "../components/slide-action";
test("notes offer three optional compact controls with one common save form",()=>{
 const markup=renderToStaticMarkup(<CustomerNotesEditor notes={{version:1}} status="ORDER_PLACED" busy={false} onSave={async()=>null}/>);
 for(const label of ["Cooking instructions","Delivery instructions","Handover preference"])assert.ok(markup.includes(label));
 assert.equal((markup.match(/class="order-note-chip"/g)||[]).length,3);
 assert.equal((markup.match(/<form/g)||[]).length,1);
 assert.equal((markup.match(/aria-expanded="false"/g)||[]).length,3);
 assert.ok(!markup.includes("required"));
});
test("uniform slider retains accessible confirmation and shows three decorative chevrons",()=>{
 for(const reverse of [false,true]){
  const markup=renderToStaticMarkup(<SlideAction label="Pay securely" onConfirm={()=>{}} reverse={reverse}/>);
  assert.match(markup,/aria-label="Pay securely"/);
  assert.match(markup,/class="slide-chevrons" aria-hidden="true"><i><\/i><i><\/i><i><\/i>/);
  assert.ok(markup.includes(reverse?"Slide left to Pay securely":"Slide right to Pay securely"));
 }
});

import {NotificationActiveWork} from "../components/notification-active-work";

test("the bell exposes a distinct active orders tab", () => {
  const html = renderToStaticMarkup(<NotificationFeedTabs view="active" newCount={3} showActive onViewChange={() => {}}/>);
  assert.match(html, /aria-pressed="true"><span class="notification-filter-label">Active orders/);
  assert.equal((html.match(/aria-pressed="true"/g) ?? []).length, 1);
});

test("active orders show status, payment, time and the tracking destination", () => {
  const html = renderToStaticMarkup(<NotificationActiveWork href="/customer/orders" orders={[{
    id:"sample",title:"Sample kitchen",detail:"1 × Sample meal",status:"OUT_FOR_DELIVERY",
    paymentStatus:"CAPTURED",scheduledFor:"2026-12-24T07:00:00.000Z",href:"/order-updates/sample",
  }]}/>);
  for(const copy of ["Sample kitchen","Sample meal","out for delivery","captured","Scheduled","Track delivery"]) {
    assert.ok(html.includes(copy),copy);
  }
  assert.match(html,/href="\/order-updates\/sample"/);
  assert.match(html,/href="\/customer\/orders#order-history"/);
});