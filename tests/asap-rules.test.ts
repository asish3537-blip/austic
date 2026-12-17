import assert from "node:assert/strict";
import test from "node:test";
import {asapDistanceAllowed, asapParcelFits, asapVehicleAllowed} from "../lib/asap-rules";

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
  assert.equal(asapDistanceAllowed(15000), true);
  assert.equal(asapDistanceAllowed(15000.01), false);
  assert.equal(asapDistanceAllowed(19500, "practice"), true);
  assert.equal(asapDistanceAllowed(19, "practice"), false);
  assert.equal(asapDistanceAllowed(Infinity, "practice"), false);
});
