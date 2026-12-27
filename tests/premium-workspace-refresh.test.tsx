import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {renderToStaticMarkup} from "react-dom/server";
import {NotificationCenter} from "../components/notification-center";
import {CustomerHomeShortcuts} from "../components/customer-home-shortcuts";
const source=(path:string)=>readFileSync(path,"utf8");
test("home welcome precedes five shortcuts and distinct discovery filters",()=>{
 const page=source("app/(protected)/customer/dashboard/page.tsx");
 assert.ok(page.indexOf("<OfferHero")<page.indexOf("<CustomerHomeShortcuts"));
 const shortcuts=renderToStaticMarkup(<CustomerHomeShortcuts offer={null} extra={[]}/>);
 for(const name of ["Paustik Pantry","Coupons &amp; vouchers","Paustik Pay","Earn with Paustik"])assert.ok(shortcuts.includes(name));
 const css=source("app/premium-workspace-refresh.css");
 for(const group of ["period","diet","delivery"])assert.ok(css.includes("data-filter-group="+group));
 assert.match(css,/font-size:17px/);
});
test("Orders mode uses isolated data and omits notification controls",()=>{
 const ui=source("components/notification-center.tsx");
 assert.match(ui,/ordersOnly\?\{ordersOnly:"1"\}/);
 assert.match(ui,/\{!ordersOnly&&<div className="notification-sound-controls">/);
 assert.match(ui,/if\(!ordersOnly\)\{observeSound/);
 const route=source("app/api/notifications/route.ts");
 assert.ok(route.indexOf('params.get("ordersOnly")==="1"')<route.indexOf("prisma.notification.findMany"));
 assert.match(route,/loadActiveWork\(user,true\)/);
 const html=renderToStaticMarkup(<NotificationCenter ordersOnly initialView="latest"/>);
 assert.match(html,/Open active orders/);
 assert.doesNotMatch(html,/Mark all as read|Enable sound|New updates/);
});
test("weekly repeat defaults to draft and explicit publication is kitchen gated",()=>{
 const route=source("app/api/mother/menu/repeat-week/route.ts");
 assert.match(route,/publish:z.boolean\(\).default\(false\)/);
 assert.match(route,/if\(x.publish&&!ready\)throw/);
 assert.match(route,/const published=x.publish&&ready/);
 assert.match(route,/await lockMenu/);
 const ui=source("components/weekly-menu-repeat.tsx");
 assert.match(ui,/\[publish,setPublish\]=useState\(false\)/);
 assert.match(ui,/Save repeated week as draft/);
});
