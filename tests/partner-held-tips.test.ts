import test from "node:test";
import assert from "node:assert/strict";
import { heldTips } from "../lib/partner-held-tips";

test("kitchen wallet reads captured live net tips for this beneficiary only", async () => {
  const db = { kitchenTip: { aggregate: async (query: unknown) => {
    assert.deepEqual(query, {
      where: { beneficiaryId:"k1", providerMode:"live", paymentStatus:"CAPTURED",
        disputedAt:null, refundRequestedAt:null, refundedPaise:0,
        payoutStatus:{in:["NONE","REQUESTED","CLAIMED"]} },
      _sum:{kitchenPaise:true},
    });
    return {_sum:{kitchenPaise:1801}};
  } } } as unknown as Parameters<typeof heldTips>[0];
  assert.equal(await heldTips(db,"k1","MOTHER"),1801);
});

test("rider wallet excludes refund requests and reports zero for no held rows", async () => {
  const db = { riderTipPayment: { aggregate: async (query: unknown) => {
    assert.deepEqual(query, {
      where:{riderId:"r1", providerMode:"live", status:"CAPTURED_HELD", refundRequestedAt:null},
      _sum:{riderNetPaise:true},
    });
    return {_sum:{riderNetPaise:null}};
  } } } as unknown as Parameters<typeof heldTips>[0];
  assert.equal(await heldTips(db,"r1","DELIVERY_AGENT"),0);
});
