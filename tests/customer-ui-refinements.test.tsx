import test from "node:test";
import assert from "node:assert/strict";
import {renderToStaticMarkup} from "react-dom/server";
import {kitchenDietMarks} from "../lib/customer-kitchen-types";
import {PartnerWorkHighlights} from "../components/partner-work-highlights";
import {KitchenDietMarks} from "../components/kitchen-diet-marks";
import {readFileSync} from "node:fs";

test("kitchen diet marks reflect all published categories and never invent a diet",()=>{
  assert.deepEqual(kitchenDietMarks([{category:"VEGAN"},{category:"VEGETARIAN"},{category:"NON_VEGETARIAN"}]),{veg:true,nonveg:true});
  assert.deepEqual(kitchenDietMarks([{category:"VEGAN"}]),{veg:true,nonveg:false});
  assert.deepEqual(kitchenDietMarks([{category:"NON_VEGETARIAN"}]),{veg:false,nonveg:true});
  assert.deepEqual(kitchenDietMarks([{category:"UNKNOWN"},{}]),{veg:false,nonveg:false});
  const mixed=renderToStaticMarkup(<KitchenDietMarks meals={[{category:"VEGETARIAN"},{category:"NON_VEGETARIAN"}]}/>);
  assert.match(mixed,/is-veg/);assert.match(mixed,/is-nonveg/);
  assert.equal(renderToStaticMarkup(<KitchenDietMarks meals={[]}/>),"");
});
test("weekly meal actions appear before eligible choices, while reserve still needs the quote",()=>{
  const source=readFileSync("components/weekly-plan-picker.tsx","utf8");
  const nav=source.indexOf("subscription-day-navigation"), options=source.indexOf("plan-list-options");
  assert.ok(nav>=0&&options>nav);
  assert.match(source,/chosenIds\.includes\(menu\.menuId\)\)return/);
  assert.match(source,/disabled=\{unavailable\} onChange=\{\(\)=>choose\(menu\)\}/);
  assert.match(source,/!readyReview\|\|!delivery\?\.available\|\|!review\.quote/);
});

test("hero shortcuts use the original service marks and translated compact descriptions",()=>{
  const source=readFileSync("components/offer-hero.tsx","utf8");
  assert.match(source,/<AsapWordmark\/><small className="pk-hero-service-caption">/);
  assert.match(source,/<ScoofooWordmark compact\/><small className="pk-hero-service-caption">/);
  const words=readFileSync("lib/usability-translations.ts","utf8");
  assert.match(words,/"Home-to-home tiffin delivery":/);
  assert.match(words,/"Home-to-school tiffin delivery":/);
});

test("partner utility actions retain role-specific targets in the shared footer",()=>{
  const source=readFileSync("components/account-navigation.tsx","utf8");
  assert.match(source,/role==="MOTHER"&&<Link[^>]*href="\/mother\/dashboard#weekly-menu"/);
  assert.match(source,/role==="DELIVERY_AGENT"&&<Link[^>]*href="\/delivery\/dashboard#delivery-route"/);
  assert.match(source,/<AppNotificationLink placement="dock"\/>/);
  assert.match(source,/<GoToTop revealOnScroll\/>/);
});

test("partner dashboards keep their role-specific location and menu targets in the shared hero",()=>{
  const hero=readFileSync("components/partner-work-highlights.tsx","utf8");
  assert.match(hero,/ops-overview/);assert.doesNotMatch(hero,/MarketSlides|HeroFoodVideo/);
  const kitchen=renderToStaticMarkup(<PartnerWorkHighlights role="MOTHER" highlights={[]}/>);
  const rider=renderToStaticMarkup(<PartnerWorkHighlights role="DELIVERY_AGENT" highlights={[]}/>);
  assert.match(kitchen,/href="#weekly-menu"/);assert.match(kitchen,/href="#incoming-orders"/);
  assert.equal((rider.match(/href="#available-jobs"/g)??[]).length,1);
  assert.equal((rider.match(/href="#delivery-route"/g)??[]).length,1);
  assert.match(readFileSync("components/mother-workspace.tsx","utf8"),/id="kitchen-location"/);
  assert.match(readFileSync("components/delivery-workspace.tsx","utf8"),/locationValue=\{\(jobs.area\?\.hasPin\|\|jobs.area\?\.pin\)/);
});

test("delivery offer actions precede the visible route details without a dropdown",()=>{
 const source=readFileSync("components/delivery-workspace.tsx","utf8");
 const dialog=source.slice(source.indexOf('<dialog ref={modal}'),source.indexOf('</dialog>',source.indexOf('<dialog ref={modal}')));
 assert.ok(dialog.indexOf("delivery-offer-actions")<dialog.indexOf("pk-offer-route"));
 assert.match(dialog,/label="Decline" reverse/);
 assert.match(dialog,/void claim\(offer\)/);
 assert.match(dialog,/void decline\(offer\)/);
 assert.match(dialog,/offer\.pickup/);
 assert.match(dialog,/offer\.dropoff/);
 assert.doesNotMatch(dialog,/<details/);
 const shared=readFileSync("components/action-request-queue.tsx","utf8");
 assert.match(shared,/data-paired=/);
 assert.match(shared,/onClick=\{dismiss\}>\{t\("Not now"\)\}/);
 assert.match(shared,/a\.run\?<SlideAction/);
});


test("reminder strips use the live action list and remain after popup dismissal",()=>{
 const source=readFileSync("components/action-request-queue.tsx","utf8");
 assert.match(source,/const reminders=reminder\?items\.filter/);
 assert.match(source,/onOpen=\{\(\)=>setSelected\(nextReminder.id\)\}/);
 assert.doesNotMatch(source,/const reminders=[^;]*(seen|paymentReminderDismissed)/);
 const global=readFileSync("components/booking-action-alert.tsx","utf8");
 const mother=readFileSync("components/mother-workspace.tsx","utf8");
 const rider=readFileSync("components/delivery-workspace.tsx","utf8");
 for(const s of [global,mother])assert.match(s,/ActionRequestQueue popupOnly reminder/);
 assert.match(rider,/<ReminderStrip key=\{j.deliveryId\}/);
 const css=readFileSync("app/partner-dashboard-polish.css","utf8");
 assert.match(css,/height:38px;min-height:38px/);
 assert.match(css,/width:12px!important;height:12px!important/);
 assert.match(css,/--pk-content-gutter:16px/);
 assert.match(css,/padding-top:12px!important;padding-inline:var\(--pk-content-gutter\)/);
 assert.match(css,/width:min\(420px,calc\(100vw - 32px\)\)/);
 assert.match(css,/max-width:calc\(100% - 32px\)/);
});


test("compact checkout keeps one accessible swipe, optional bill detail and acknowledged reservation",()=>{
 const source=readFileSync("components/meal-requests.tsx","utf8");
 assert.match(source,/pk-compact-bill/);assert.match(source,/pk-bill-plus/);
 assert.match(source,/action==="reserve"&&data.status==="PLACED"/);
 assert.match(source,/paymentMode==="delivery"\?"reserve":"pay"/);
 assert.match(source,/mb-coupon mb-offers mb-optional/);
});
test("crimson action overlays show actual kitchen total and unpaid QR portions are included in the planning count",()=>{
 const css=readFileSync("app/partner-dashboard-polish.css","utf8");
 assert.match(css,/linear-gradient\(135deg,#a82930,#77202f\)/);
 assert.match(css,/\.slide-action-label strong/);
 assert.match(readFileSync("components/mother-workspace.tsx","utf8"),/payment:\{amount:new Intl.NumberFormat/);
 assert.match(readFileSync("components/mother-demand.tsx","utf8"),/demand\.pending\+demand\.confirmedPortions/);
});
