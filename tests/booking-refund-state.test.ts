import test from "node:test";
import assert from "node:assert/strict";
import {bookingRefundState} from "../lib/booking-refund-state";
import {mealDeliveryDisplay} from "../lib/meal-delivery-display";

const cancelled={status:"CANCELLED",paymentStatus:"CAPTURED"};
const row=(status:string)=>({order:cancelled,sourceRefund:{status}});
test("replayed captures retain the actual refund status",()=>{
  assert.deepEqual(bookingRefundState([row("PENDING")]),{paid:true,refundPending:true});
  assert.deepEqual(bookingRefundState([row("PROCESSED")]),{paid:true,refundProcessed:true});
  assert.deepEqual(bookingRefundState([row("PROCESSED"),row("PENDING")]),{paid:true,refundPending:true});
  assert.deepEqual(bookingRefundState([row("FAILED")]),{paid:true,refundReviewRequired:true});
  assert.deepEqual(bookingRefundState([{order:cancelled}]),{paid:true,refundReviewRequired:true});
  assert.equal(bookingRefundState([{order:{status:"DELIVERED",paymentStatus:"CAPTURED"}}]),null);
});
test("75 rupees of food plus one 9 rupee trip shows 80 plus 4 on the menu",()=>{
  const display=mealDeliveryDisplay([75],[9]);
  assert.equal(display.menuSubtotal,80);
  assert.equal(display.itemizedDelivery,4);
  assert.equal(display.menuSubtotal+display.itemizedDelivery,display.foodSubtotal+display.fullDelivery);
});
