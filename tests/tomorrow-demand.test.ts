import {reservationExpired} from "../lib/meal-dispatch-day";
import test from "node:test";
import assert from "node:assert/strict";
import {requestedTrips,tomorrowDemand,tomorrowWindow,upcomingDemand,demandTotal} from "../lib/tomorrow-demand";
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

test("seven IST dates include owner-scoped multi-day requests and distinguish QR, paid and unpaid portions",()=>{
 const now=new Date("2027-01-01T18:29:59Z");
 const trip=(day:number,owner="one")=>({owner,slot:"2027-01-0"+day+"T07:00:00Z",meals:["5 × Dal","2 × Rice"]});
 const rows=requestedTrips([{summary:{trips:[trip(1),trip(2),trip(3),trip(3,"two"),trip(8),trip(9)]}}],"one",now,7);
 const paid={...rows[0],paymentStatus:"CAPTURED"};
 const qr={...rows[0],policySnapshot:{paymentMode:"COD",qrOnly:true}};
 const dates=upcomingDemand([...rows,paid,qr],now);
 assert.equal(dates.length,7);
 assert.equal(dates[0].date,"2027-01-02");
 assert.equal(dates[6].date,"2027-01-08");
 assert.deepEqual([dates[0].paid,dates[0].pending,dates[0].confirmedPortions,demandTotal(dates[0])],[7,7,7,21]);
 assert.equal(demandTotal(dates[1]),7);
 assert.equal(demandTotal(dates[2]),0);
 assert.equal(demandTotal(dates[6]),7);
});

test("separate seven-portion paid and pending households, expiration and capture snapshots",()=>{
 const now=new Date("2027-01-01T08:00:00Z");
 const trip={owner:"k",slot:"2027-01-02T07:00:00Z",meals:["5 × Dal","2 × Rice"]};
 const [pending]=requestedTrips([{summary:{trips:[trip]}}],"k",now);
 const paid={...pending,paymentStatus:"CAPTURED"};
 const snapshot=(rows:typeof paid[])=>{const day=tomorrowDemand(rows);return [demandTotal(day),day.paid,day.pending]};
 assert.deepEqual(snapshot([paid,pending]),[14,7,7]);
 const reservation={orderNumber:"PS-demand",subscriptionId:null,orderedAt:now,weeklyPaymentDueAt:null,policySnapshot:{reservationMinutes:120}};
 const atExpiry=new Date(now.getTime()+7200000);
 assert.equal(reservationExpired(reservation,new Date(atExpiry.getTime()-1)),false);
 assert.deepEqual(snapshot([paid,...(reservationExpired(reservation,atExpiry)?[]:[pending])]),[7,7,0]);
 assert.deepEqual(snapshot([paid,{...pending,paymentStatus:"CAPTURED"}]),[14,14,0]);
});
