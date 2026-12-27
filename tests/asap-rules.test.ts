import assert from "node:assert/strict";
import test from "node:test";
import {validTiffinWeight,asapDistanceAllowed, asapParcelFits, asapVehicleAllowed} from "../lib/asap-rules";

test("ASAP limits apply to the sealed package in any orientation", () => {
  assert.equal(asapParcelFits([20,30,25],5000),true);
  for (const size of [[31,25,20],[30,26,20],[30,25,21],[30,25,0],[30,25],[30,25,10.5]]) {
    assert.equal(asapParcelFits(size,4000),false);
  }
  assert.equal(asapParcelFits([20,20,20],5001),false);
});

test("ASAP admits motorcycle and scooter profiles for the small-package pilot", () => {
  assert.equal(asapVehicleAllowed("Scooter"),true);
  assert.equal(asapVehicleAllowed(" motorcycle "),true);
  assert.equal(asapVehicleAllowed("Bicycle"),false);
  assert.equal(asapVehicleAllowed("Other"),false);
});

test("only practice parcels can exceed the live delivery range", () => {
  assert.equal(asapDistanceAllowed(20000), true);
  assert.equal(asapDistanceAllowed(25000), true);
  assert.equal(asapDistanceAllowed(25000.01), false);
  assert.equal(asapDistanceAllowed(19500, "practice"), true);
  assert.equal(asapDistanceAllowed(19, "practice"), false);
  assert.equal(asapDistanceAllowed(Infinity, "practice"), false);
});

test("tiffin weight accepts whole grams through five kilograms",()=>{
 for(const weight of [1,500,1200,5000])assert.equal(validTiffinWeight(weight),true);
 for(const weight of [-1,0,0.5,5001,NaN,Infinity])assert.equal(validTiffinWeight(weight),false);
});
