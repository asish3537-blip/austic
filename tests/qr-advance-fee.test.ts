import test from "node:test";
import assert from "node:assert/strict";
import {qrAdvanceWaiver,qrCollectionFeePaise,isQrAdvanceWindow,isQrAdvancePriceLocked,payLaterTripFee,payLaterSelectionAllowed} from "../lib/pay-later";

const policy={combinedMealVersion:1,paymentMode:"COD",qrOnly:true,singleMealCodVersion:1,collectionFeePaise:500};
const payment={status:"PENDING",provider:"cash_on_delivery",idempotencyKey:null,providerPaymentId:null,weeklyPaymentId:null};
const trip={snapshot:policy,status:"CONFIRMED",paymentStatus:"PENDING",totalPaise:6800,duePaise:6800,payment};

test("one-time or weekly delivery receives exactly one ₹5 advance waiver",()=>{
 assert.equal(qrAdvanceWaiver(trip),500);
 assert.equal(qrAdvanceWaiver({...trip,snapshot:{...policy,qrPlanVersion:1,includesMealPlan:true}}),500);
 assert.equal(trip.duePaise-qrAdvanceWaiver(trip),6300);
 for(const days of [3,5,7]){
  const reserved=days*(6300+payLaterTripFee("delivery"));
  const payAllDays=days*(6800-qrAdvanceWaiver(trip));
  assert.equal(reserved-payAllDays,500*days);
  assert.equal(payLaterSelectionAllowed(Array.from({length:days},()=>({kind:"meal",plan:true})),true),true);
 }
});
test("at pickup or later, terminal state, existing provider order, wallet debit or malformed policy cannot reduce a balance",()=>{
 for(const status of ["PICKED_UP","OUT_FOR_DELIVERY","DELIVERED","CANCELLED","FAILED"])assert.equal(qrAdvanceWaiver({...trip,status}),0);
 for(const p of [{...payment,status:"CAPTURED"},{...payment,provider:"razorpay",idempotencyKey:"razorpay:live:order_existing"},{...payment,providerPaymentId:"pay_existing"},{...payment,weeklyPaymentId:"existing"}])assert.equal(qrAdvanceWaiver({...trip,payment:p}),0);
 assert.equal(qrAdvanceWaiver({...trip,duePaise:5800}),0);
 assert.equal(qrAdvanceWaiver({...trip,totalPaise:500,duePaise:500}),0);
 assert.equal(qrAdvanceWaiver({...trip,snapshot:{...policy,collectionFeePaise:501}}),0);
 assert.equal(qrAdvanceWaiver({...trip,snapshot:{...policy,combinedMealVersion:0}}),0);
 assert.equal(qrAdvanceWaiver({...trip,snapshot:{...policy,qrOnly:false}}),0);
 assert.equal(qrAdvanceWaiver({...trip,paymentStatus:"CAPTURED"}),0);
});
test("locked amount does not receive a second waiver, while unstarted orders retain the collection fee",()=>{
 const locked={...policy,collectionFeePaise:0,waivedCollectionFeePaise:500};
 assert.equal(isQrAdvancePriceLocked(locked),true);
 assert.equal(qrCollectionFeePaise(locked),0);
 assert.equal(qrAdvanceWaiver({...trip,snapshot:locked,totalPaise:6300,duePaise:6300}),0);
 assert.equal(isQrAdvancePriceLocked(policy),false);
 assert.equal(qrCollectionFeePaise(policy),500);
 assert.equal(isQrAdvanceWindow("DELIVERY_ASSIGNED"),true);
 assert.equal(isQrAdvanceWindow("OUT_FOR_DELIVERY"),false);
});
