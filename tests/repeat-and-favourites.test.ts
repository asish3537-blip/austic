import {test} from "node:test";
import assert from "node:assert/strict";
import {weeklyRepeatDates,mapWeeklySlot} from "../lib/weekly-menu-repeat";
import {riderFavouriteTarget,riderFavouriteKey} from "../lib/rider-favourites";
import {readFileSync} from "node:fs";
test("repeat weekly maps Monday to Sunday across year boundaries",()=>{
 const start=new Date("2026-12-21"),end=new Date("2026-12-27"),now=new Date("2026-12-27T10:00:00Z");
 const dates=weeklyRepeatDates(start,end,"2026-12-28",now);
 assert.equal(mapWeeklySlot(start,start,dates,"08:30",now).toISOString().slice(0,10),"2026-12-28");
 assert.equal(mapWeeklySlot(start,end,dates,"19:00",now).toISOString().slice(0,10),"2027-01-03");
 assert.throws(()=>weeklyRepeatDates(start,end,"2026-12-29",now));
 assert.throws(()=>weeklyRepeatDates(start,end,"2026-12-21",now));
 assert.throws(()=>mapWeeklySlot(start,new Date("2026-12-28"),dates,"12:00",now));
});
test("favourite keys isolate kitchen, customer and order targets",()=>{
 const order={id:"order",kitchenId:"kitchen",customerId:"customer"};
 assert.equal(riderFavouriteTarget("KITCHEN",order),"kitchen");
 assert.equal(riderFavouriteTarget("CUSTOMER",order),"customer");
 assert.equal(riderFavouriteTarget("ORDER",order),"order");
 assert.notEqual(riderFavouriteKey("KITCHEN","a"),riderFavouriteKey("CUSTOMER","a"));
});
test("repeat order is visible outside help, feedback is last, favourite actions use accessible pressed state",()=>{
 const history=readFileSync("components/customer-order-history.tsx","utf8");
 assert.match(history,/showRepeat=\{order.status!=="DELIVERED"\}/);
 assert.ok(history.indexOf('className="pk-reorder-action"')>history.indexOf('className="order-tools"'));
 assert.ok(history.indexOf('className="pk-reorder-action"')<history.indexOf("<OrderFeedback"));
 const rider=readFileSync("components/rider-favourites.tsx","utf8");
 assert.match(rider,/aria-pressed=\{saved\}/);
 assert.match(rider,/do not affect job allocation/);
 for(const role of ["customer","mother","delivery"])assert.match(readFileSync("app/(protected)/"+role+"/dashboard/page.tsx","utf8"),/<(?:PartnerFeedback|WorkspaceFeedbackLink|CustomerFeedbackSection)/);
});
