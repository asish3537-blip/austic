import test from "node:test";
import assert from "node:assert/strict";
import {tomorrowDemand,tomorrowWindow} from "../lib/tomorrow-demand";
test("next IST service day and year rollover",()=>{
 const w=tomorrowWindow(new Date("2026-12-31T18:29:59Z"));
 assert.equal(w.gte.toISOString(),"2026-12-31T18:30:00.000Z");
 assert.equal(w.lt.toISOString(),"2027-01-01T18:30:00.000Z");
});
test("count deliveries once, keep portions separate past the 30 row dashboard limit",()=>{
 const row={scheduledFor:new Date("2027-01-01T07:00:00Z"),paymentStatus:"CAPTURED",policySnapshot:{},items:[{mealName:"Dal",quantity:2},{mealName:"Rice",quantity:1}]};
 const d=tomorrowDemand([...Array(31).fill(row),{...row,paymentStatus:"PENDING"},{...row,paymentStatus:"REFUNDED"},{...row,paymentStatus:"PENDING",policySnapshot:{paymentMode:"COD"}}]);
 assert.deepEqual([d.paid,d.pending,d.paidDeliveries,d.pendingDeliveries],[93,3,31,1]);
 assert.deepEqual(d.meals[0],{slot:"12:30",name:"Dal",paid:62,pending:2});
});