import {test} from "node:test";
import assert from "node:assert/strict";
import {declinedOfferReviewFilter,pendingPaymentFilter,pendingCancellationFilter,pendingMealChangeFilter} from "../lib/admin-offer-monitor";
import {fulfilmentFilter} from "../lib/cod";

test("declined offer monitoring is restricted to the current IST service day",()=>{
  const before=declinedOfferReviewFilter(new Date("2026-12-28T18:29:59Z"));
  const after=declinedOfferReviewFilter(new Date("2026-12-28T18:30:00Z"));
  assert.deepEqual(before.scheduledFor,{gte:new Date("2026-12-27T18:30:00Z"),lt:new Date("2026-12-28T18:30:00Z")});
  assert.deepEqual(after.scheduledFor,{gte:new Date("2026-12-28T18:30:00Z"),lt:new Date("2026-12-29T18:30:00Z")});
});
test("review uses one order with saved declines, existing fulfilment rules and unassigned status",()=>{
  const where=declinedOfferReviewFilter();
  assert.deepEqual(where.courierDeclines,{some:{}});
  assert.equal(where.bulkDeliveryRequest,null);
  assert.deepEqual(where.status,{in:["CONFIRMED","PREPARING","READY_FOR_PICKUP"]});
  assert.deepEqual(where.AND,[fulfilmentFilter,{OR:[{delivery:null},{delivery:{is:{agentId:null,acceptedAt:null,status:"ASSIGNED"}}}]}]);
  assert.deepEqual(where.orderNumber,{not:{startsWith:"TEST-"}});
});
test("pending payment and request monitors exclude synthetic records and completed payments",()=>{
  assert.deepEqual(pendingPaymentFilter.status,{notIn:["DELIVERED","FAILED","CANCELLED"]});
  assert.equal(pendingPaymentFilter.paymentStatus,"PENDING");
  assert.deepEqual(pendingPaymentFilter.customer,{email:{not:{endsWith:"@paustik.invalid"}}});
  assert.equal(pendingCancellationFilter.status,"PENDING");
  assert.equal(pendingMealChangeFilter.status,"PENDING");
  assert.deepEqual(pendingMealChangeFilter.order.orderNumber,{not:{startsWith:"TEST-"}});
});
