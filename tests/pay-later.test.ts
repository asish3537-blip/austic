import test from "node:test";
import assert from "node:assert/strict";
import {payLaterSelectionAllowed,payLaterTripFee} from "../lib/pay-later";
import {quoteMealRequest,type ResolvedCartLine} from "../lib/combined-cart-pricing";
import {reservationExpired} from "../lib/meal-dispatch-day";
import {qrPlanPolicy,isQrPlan} from "../lib/cod";
import {matchesCustomerPayment,groupedOrderCount} from "../lib/order-view";

test("only eligible meal selections, never Pantry, may reserve Pay later",()=>{
 assert.equal(payLaterSelectionAllowed([{kind:"meal",plan:false}],false),true);
 assert.equal(payLaterSelectionAllowed([{kind:"meal",plan:true}],false),false);
 assert.equal(payLaterSelectionAllowed([{kind:"meal",plan:true}],true),true);
 assert.equal(payLaterSelectionAllowed([{kind:"meal",plan:true},{kind:"product",plan:false}],true),false);
 assert.equal(payLaterSelectionAllowed([],true),false);
});
for(const days of [1,3,5,7])test(`₹5 per compatible physical trip for ${days} day(s), not per item`,()=>{
 const lines:ResolvedCartLine[]=Array.from({length:days},(_,i)=>({key:"meal-"+i,kind:"meal",planId:"plan",kitchenId:"k",addressId:"a",scheduledFor:new Date(Date.UTC(2027,0,i+3,7)),quantity:2,unitFoodPaise:10000,distanceMeters:1500,configuredDeliveryPaise:1900}));
 lines.push({...lines[0],key:"extra-meal",quantity:1});
 const quote=quoteMealRequest(lines,{firstOrderEligible:false});
 assert.equal(quote.groups.length,days);
 assert.equal(payLaterTripFee("prepaid"),0);
 assert.equal(quote.groups.reduce((sum,g)=>sum+g.amountDuePaise+payLaterTripFee("delivery"),0),quote.amountDuePaise+500*days);
 assert.equal(1900+payLaterTripFee("delivery"),2400);
});
test("valid QR plan is not advance-expired; incomplete or legacy plan is",()=>{
 const order={orderNumber:"PS-valid",subscriptionId:"plan",orderedAt:new Date(0),weeklyPaymentDueAt:new Date(100),policySnapshot:{...qrPlanPolicy,reservationMinutes:120}};
 assert.equal(isQrPlan(order),true);
 assert.equal(reservationExpired(order,new Date(8000000)),false);
 assert.equal(reservationExpired({...order,policySnapshot:{...order.policySnapshot,qrPlanVersion:0}},new Date(8000000)),true);
});
test("authorized pending Pay later is distinct from unpaid; grouped plan stays one card",()=>{
 const row={id:"1",orderNumber:"PS-plan",subscriptionId:"p",paymentStatus:"PENDING",policySnapshot:qrPlanPolicy};
 const other={...row,id:"2",paymentStatus:"CAPTURED"};
 const unpaid={...row,id:"3",subscriptionId:"q",policySnapshot:{}};
 assert.equal(matchesCustomerPayment(row,"delivery"),true);
 assert.equal(matchesCustomerPayment(row,"unpaid"),false);
 assert.equal(matchesCustomerPayment(other,"paid"),true);
 assert.equal(matchesCustomerPayment(unpaid,"unpaid"),true);
 assert.equal(groupedOrderCount([row,other,unpaid],"all"),2);
 assert.equal(groupedOrderCount([row,{...row,id:"4"},unpaid],"delivery"),1);
});
