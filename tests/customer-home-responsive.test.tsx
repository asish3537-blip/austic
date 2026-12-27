import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {renderToStaticMarkup} from "react-dom/server";
import {KitchenAreaCheck} from "../components/kitchen-area-check";
import {appNavigation,activeNavigationIndex} from "../lib/app-navigation";
import {KitchenCardCover} from "../components/kitchen-card-cover";

test("location check is retained as last section even when delivery is available",()=>{
 const html=renderToStaticMarkup(<KitchenAreaCheck always available hasDeliveryPin hasDeliverableKitchen areaOperational deliveryArea="Kesura, Bhubaneswar" postalCode="751018"/>);
 assert.match(html,/customer-area-check/);
 assert.match(html,/Check if Paustik operates in your area/);
 assert.match(html,/Kesura, Bhubaneswar/);
 assert.match(html,/Delivery available/);
 assert.match(html,/value="751018"/);
 assert.match(html,/Check postcode availability/);
 assert.match(html,/account\/settings#delivery-address/);
});
test("uploaded kitchen logo/photo crop fills the card without destructive changes",()=>{
 const css=readFileSync("app/compact-kitchen-cards.css","utf8");
 assert.match(css,/\.kitchen-card-cover \.kitchen-card-upload \{[\s\S]*?padding:0!important;object-fit:cover;object-position:center/);
 const html=renderToStaticMarkup(<KitchenCardCover name="Kitchen" image="/test-upload.png" kind="logo"/>);
 assert.match(html,/src="\/test-upload.png"/);
 assert.match(html,/Approved kitchen/);
});
test("customer order records stack at tablet widths and use a bounded grid only in wide containers",()=>{
 const css=readFileSync("app/customer-home-responsive.css","utf8");
 assert.match(css,/\.customer-record-list > li \{\s*display:grid;grid-template-columns:minmax\(0,1fr\)/);
 assert.match(css,/@container \(min-width:900px\)/);
 assert.match(css,/\.upi-payment :is\(\.slide-control,\.slide-track\)[\s\S]*?max-width:100%/);
 const history=readFileSync("components/customer-order-history.tsx","utf8");
 const meal=history.indexOf('className="customer-order-meal-title"'),payment=history.indexOf('className="customer-record-meta"'),extra=history.indexOf('className="customer-record-extras"');
 assert.ok(meal>0&&meal<payment&&payment<extra);
 assert.match(history,/Scheduled delivery/);
});
test("customer Orders navigation lands directly on the real My orders active section",()=>{
 assert.equal(appNavigation.CUSTOMER[1].href,"/customer/orders#order-history");
 assert.equal(activeNavigationIndex("CUSTOMER","/customer/orders","#order-history"),1);
 const layout=readFileSync("app/(protected)/layout.tsx","utf8");
 assert.doesNotMatch(layout,/customer-orders-shortcut/);
 const shared=readFileSync("components/account-navigation.tsx","utf8");
 assert.match(shared,/<CustomerCartProvider[^>]*>\{content\}\{customerHome\(path,role\)\?<CustomerHomeUtilities\/>:<CustomerOrdersShortcut\/>\}/);
 assert.match(shared,/<div ref=\{row\} className="customer-home-utility-row"><CustomerOrdersShortcut\/>/);
 assert.match(shared,/path==="\/customer\/dashboard"/);
 const shortcut=readFileSync("components/customer-orders-shortcut.tsx","utf8");
 assert.match(shortcut,/ordersUrl="\/customer\/orders#order-history"/);
 assert.match(shortcut,/target\.focus/);
 assert.match(shortcut,/target\.scrollIntoView/);
 const workspace=readFileSync("components/workspace-controls.tsx","utf8");
 assert.doesNotMatch(workspace,/paustik-open-active-orders/);
 const menu=readFileSync("components/account-menu.tsx","utf8");
 assert.match(menu,/href="\/customer\/orders#order-history"/);
 assert.match(menu,/href="\/account\/settings#email-preferences"/);
 const active=readFileSync("lib/active-work.ts","utf8");
 assert.match(active,/customer\/orders#order-/);
 assert.match(active,/customer\/purchases#order-/);
});

test("tracking status and dates stack in narrow panels at any viewport size",()=>{
 const css=readFileSync("app/customer-home-responsive.css","utf8");
 assert.match(css,/\.paustik-milestones > li \{\s*display:grid;grid-template-columns:minmax\(0,1fr\)/);
 assert.match(css,/@container \(min-width:520px\)/);
 assert.match(css,/grid-column:1;min-width:0;max-width:100%;white-space:normal;word-break:normal/);
});
