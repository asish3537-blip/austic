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
  assert.match(html,/Latest updates/);
  assert.match(html,/New updates/);
  assert.match(html,/class="notification-filter-count">3<\/b>/);
  assert.match(html,view==="latest"?/aria-pressed="true"><span class="notification-filter-label">Latest updates/:/aria-pressed="true"><span class="notification-filter-label">New updates/);
 }
});
const example={orderNumber:"PS-DEMO-001",status:"ORDER_PLACED",paymentStatus:"PENDING",scheduledFor:"2026-12-24T07:00:00.000Z",kitchenName:"Sample kitchen",total:"₹114.95",items:[{mealName:"Chicken meal combo",quantity:1}]};
test("order update retains the distinct order and payment states, details and target link",()=>{
 const html=renderToStaticMarkup(<OrderUpdateCard order={example} href="/customer/orders#order-demo" paymentAction={<button type="button">Pay securely</button>}/>);
 for(const value of ["PS-DEMO-001","order placed","pending","Sample kitchen","Chicken meal combo","₹114.95","Pay securely","View order"])assert.ok(html.includes(value),value);
 assert.match(html,/href="\/customer\/orders#order-demo"/);
 assert.match(html,/datetime="2026-12-24T07:00:00.000Z"/i);
 assert.match(html,/aria-labelledby="order-update-title"/);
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

import {OrderStrip} from "../components/order-strip";

test("floating orders show only two rows and link to the remaining orders", () => {
  const rows = [1, 2, 3].map(number => ({
    id: String(number),
    orderNumber: "PS-FIXTURE-00" + number,
    title: "Sample meal",
    status: "Order accepted",
    time: "2026-12-24T07:00:00.000Z",
    action: null,
  }));
  const html = renderToStaticMarkup(<OrderStrip floating rows={rows} olderOrdersHref="/customer/orders?history=1#order-history"/>);
  assert.match(html, /PS-FIXTURE-001/);
  assert.match(html, /PS-FIXTURE-002/);
  assert.doesNotMatch(html, /PS-FIXTURE-003/);
  assert.match(html, /href="\/customer\/orders\?history=1#order-history"/);
  assert.match(html, /Explore older orders/);
});
