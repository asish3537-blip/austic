import test from "node:test";
import assert from "node:assert/strict";
import {previewMealBill} from "../lib/meal-bill-preview";
const lines=[1,1,2].map((d,i)=>({key:String(i),kind:"meal" as const,kitchenId:"k",addressId:"a",quantity:1,
 scheduledFor:new Date(Date.UTC(2027,0,d,7)),unitFoodPaise:10000,distanceMeters:4000,configuredDeliveryPaise:null,
 planId:i===2?"plan":undefined}));
test("two trips incur ₹10 only on delivery, illustrative GST is ₹15 on food only",()=>{
 for(const mode of ["prepaid","delivery"] as const)for(const gst of [false,true]){
  const bill=previewMealBill(lines,{firstOrderEligible:false},mode,gst);
  assert.equal(bill.trips.length,2);
  assert.equal(bill.platformPaise,900);
  assert.equal(bill.gstPaise,gst?1500:0);
  assert.equal(bill.collectionFeePaise,mode==="delivery"?1000:0);
  assert.equal(bill.duePaise,34700+(gst?1500:0)+(mode==="delivery"?1000:0));
 }
});
test("eligible food discount reduces illustrative basis, wallet and delivery discount do not",()=>{
 for(const basis of ["food","delivery"] as const){
  const bill=previewMealBill(lines,{firstOrderEligible:false,discount:{basis,paise:1000},availableCreditPaise:2300},"delivery",true);
  assert.equal(bill.gstPaise,basis==="food"?1450:1500);
  assert.equal(bill.duePaise,bill.totalPaise-2300);
 }
});
