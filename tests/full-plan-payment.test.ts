import assert from "node:assert/strict";
import test from "node:test";
import {fullPlanDeadline,requiresFullPlanPayment} from "../lib/full-plan-payment";
import {reservationDeadline,reservationExpired} from "../lib/meal-dispatch-day";
test("full plan uses earliest meal deadline or two hours from reservation for all days",()=>{
 const now=new Date("2026-12-28T09:00:00Z");
 const shared=fullPlanDeadline([new Date("2026-12-28T10:00:00Z"),new Date("2027-01-01T09:00:00Z")],now);
 const order={orderedAt:now,weeklyPaymentDueAt:new Date("2027-01-01T09:00:00Z"),orderNumber:"PS-order",subscriptionId:"plan",policySnapshot:{reservationMinutes:120,fullPlanPaymentVersion:1,planPaymentDeadline:shared.toISOString()}};
 assert.equal(reservationDeadline(order)?.toISOString(),"2026-12-28T10:00:00.000Z");
 assert.equal(reservationExpired(order,new Date("2026-12-28T10:00:00Z")),true);
 assert.equal(reservationExpired({...order,policySnapshot:{reservationMinutes:120}},shared),false);
 assert.equal(requiresFullPlanPayment(null),false);
 assert.equal(requiresFullPlanPayment(order.policySnapshot),true);
});
