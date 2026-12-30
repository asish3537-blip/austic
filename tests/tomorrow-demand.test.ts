import test from "node:test";
import assert from "node:assert/strict";
import {requestedTrips,tomorrowDemand,tomorrowWindow} from "../lib/tomorrow-demand";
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
test("unplaced requests stay private to the kitchen and separate from confirmed QR deliveries",()=>{
 const now=new Date("2026-12-31T14:00:00Z");
 const trip={owner:"one",slot:"2027-01-01T07:00:00Z",meals:["2 × Dal","1 × Rice"]};
 const pending=requestedTrips([{summary:{trips:[trip,{...trip,owner:"two"},{...trip,slot:now.toISOString()}]}}],"one",now);
 assert.equal(pending.length,1);
 const d=tomorrowDemand([...pending,{...pending[0],policySnapshot:{paymentMode:"COD",qrOnly:true}}]);
 assert.deepEqual([d.pending,d.pendingDeliveries,d.confirmedPortions,d.confirmedTrips,d.paid],[3,1,3,1,0]);
 assert.equal(d.onDelivery[0].slot,"12:30");
});
