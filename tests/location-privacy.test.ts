import { test } from "node:test";
import assert from "node:assert/strict";
import { mealLocationAccess, projectMealLocations, asapLocationAccess, schoolPickupAccess, approximateDistanceKm } from "../lib/location-privacy";
const kitchen = { name: "Test kitchen", addressLine1: "PRIVATE KITCHEN HOUSE", addressLine2: "PRIVATE FLOOR", locality: "Pickup neighbourhood", city: "Test city", pinCode: "123456", latitude: 20.1234567, longitude: 85.1234567 };
const home = { addressLine1: "PRIVATE CUSTOMER HOUSE", addressLine2: "PRIVATE FLAT", locality: "Delivery neighbourhood", city: "Test city", pinCode: "654321", latitude: 20.7654321, longitude: 85.7654321 };
test("meal and store location details are gated by assignment and current leg", () => {
  const stages = ["ASSIGNED", "ACCEPTED", "GOING_TO_PICKUP", "PICKED_UP", "OUT_FOR_DELIVERY", "DELIVERED", "FAILED", "CANCELLED"];
  for (const assigned of [false, true]) for (const stage of stages) {
    const access = mealLocationAccess(assigned, stage, "DELIVERY_ASSIGNED");
    const result = projectMealLocations(kitchen, home, access);
    const body = JSON.stringify(result);
    assert.equal(body.includes(kitchen.addressLine1), assigned && stage === "GOING_TO_PICKUP");
    assert.equal(body.includes(home.addressLine1), assigned && stage === "OUT_FOR_DELIVERY");
    assert.equal(body.includes(String(kitchen.latitude)), assigned && stage === "GOING_TO_PICKUP");
    assert.equal(body.includes(String(home.latitude)), assigned && stage === "OUT_FOR_DELIVERY");
    assert.ok(result.pickup.includes(kitchen.locality));
    assert.ok(result.dropoff.includes(home.locality));
  }
});
test("terminal order state overrides stale active courier stage", () => {
  for (const state of ["CANCELLED", "FAILED", "DELIVERED"]) for (const leg of ["GOING_TO_PICKUP", "OUT_FOR_DELIVERY"]) {
    assert.deepEqual(mealLocationAccess(true, leg, state), {pickup:false,dropoff:false});
  }
});
test("ASAP owner and admin retain their own data; offers and courier legs are restricted", () => {
  for(const stage of ["OFFERED","ACCEPTED","PICKED_UP","DELIVERED","FAILED","CANCELLED"]) {
    for(const role of ["owner","admin"] as const) assert.deepEqual(asapLocationAccess(role,stage),{pickup:true,dropoff:true});
    assert.deepEqual(asapLocationAccess("offer",stage),{pickup:false,dropoff:false});
    assert.deepEqual(asapLocationAccess("courier",stage),{pickup:stage==="ACCEPTED",dropoff:stage==="PICKED_UP"});
  }
});
test("school pickup address requires approved assigned courier and ends after pickup", () => {
  for(const status of ["CONFIRMED","READY","PICKED_UP","AT_SCHOOL","EXCEPTION","RETURNED","CANCELLED","RECEIVED"]) {
    assert.equal(schoolPickupAccess(true,true,status),["CONFIRMED","READY"].includes(status));
    assert.equal(schoolPickupAccess(false,true,status),false);
    assert.equal(schoolPickupAccess(true,false,status),false);
  }
});
test("customer-facing distances are approximate whole kilometres", () => {
  assert.equal(approximateDistanceKm(2.71345),3);
  assert.equal(approximateDistanceKm(0.12345),1);
  assert.equal(approximateDistanceKm(0),0);
});
