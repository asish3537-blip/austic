import {test} from "node:test";
import assert from "node:assert/strict";
import {ASAP_INTERNAL_FEE_PAISE,minimumDeliveryChargePaise,verifiedAsapContribution,externalDeliveryProviders} from "../lib/asap-pricing";

test("internal ASAP fee retains at least five rupees when gateway cost fits its buffer",()=>{
  assert.equal(ASAP_INTERNAL_FEE_PAISE,600);
  assert.equal(verifiedAsapContribution(600,100),true);
  assert.equal(verifiedAsapContribution(600,101),false);
  assert.equal(verifiedAsapContribution(600,-1),false);
  assert.equal(verifiedAsapContribution(600,NaN),false);
});

test("external quote must cover provider and processing costs plus five rupees",()=>{
  assert.equal(minimumDeliveryChargePaise(2000,100),2600);
  assert.throws(()=>minimumDeliveryChargePaise(-1));
  assert.throws(()=>minimumDeliveryChargePaise(2000,1.5));
  assert(externalDeliveryProviders.every(provider=>!provider.enabled));
});
