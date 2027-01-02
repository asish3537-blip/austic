import {test} from "node:test";
import assert from "node:assert/strict";
import {checkoutFailureReason} from "../lib/razorpay-diagnostics";
test("Checkout diagnostics classify known failures without exposing raw provider details",()=>{
 assert.equal(checkoutFailureReason(Error("Payment is available after pickup.")),"QR_BEFORE_PICKUP_OR_MODE");
 assert.equal(checkoutFailureReason(Error("Razorpay could not complete the request.")),"PROVIDER_REQUEST_REJECTED");
 assert.equal(checkoutFailureReason(Error("secret@example.test pay_private")),"UNCLASSIFIED");
 assert.equal(checkoutFailureReason(Object.assign(new Error("private transaction"),{code:"P2034"})),"P2034");
 assert.equal(checkoutFailureReason(Object.assign(new Error("private"),{name:"TimeoutError"})),"REQUEST_TIMEOUT");
 assert.equal(checkoutFailureReason(Error("constructor")),"UNCLASSIFIED");
});
