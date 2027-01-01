import test from "node:test";
import assert from "node:assert/strict";
import {amountQr,confirmedUpiDestination} from "../lib/upi-address";

test("manual payout confirms typed UPI against decoded QR",()=>{
 assert.equal(confirmedUpiDestination(" Test.Kitchen@Bank ","test.kitchen@bank"),"test.kitchen@bank");
 assert.equal(confirmedUpiDestination("test.kitchen@bank"),"test.kitchen@bank");
 assert.throws(()=>confirmedUpiDestination("test.kitchen@bank","other.kitchen@bank"),/UPI_MISMATCH/);
 assert.throws(()=>confirmedUpiDestination("test.kitchen@bank","https://example.invalid/pay"),/INVALID_UPI/);
});
test("uploaded QR cannot override the exact payable ledger amount",()=>{
 const upi=confirmedUpiDestination("test.kitchen@bank","upi://pay?pa=test.kitchen%40bank&am=999999&tn=untrusted");
 const qr=new URL(amountQr(upi,35335));
 assert.equal(qr.searchParams.get("pa"),"test.kitchen@bank");
 assert.equal(qr.searchParams.get("am"),"353.35");
 assert.equal(qr.searchParams.get("cu"),"INR");
 assert.equal(qr.searchParams.has("tn"),false);
 assert.throws(()=>confirmedUpiDestination("test.kitchen@bank","upi://pay?pa=test.kitchen%40bank&pa=other%40bank"),/INVALID_UPI/);
 assert.throws(()=>amountQr("test.kitchen@bank",0),/INVALID_AMOUNT/);
});