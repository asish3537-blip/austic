import {test} from "node:test";
import assert from "node:assert/strict";
import {deliveryHandoverCode,matchesHandoverCode,normalizeHandoverCode} from "../lib/delivery-handover";
import {requiredOrderPhoto} from "../lib/order-photo-policy";
test("existing pickup and delivery codes remain valid without a photo",()=>{
  process.env.AUTH_SECRET="local-fixture-secret-not-production";
  const nonce="existing-assigned-order-nonce";
  for(const id of ["delivery-id:pickup","delivery-id","asap:shipment-id:pickup","asap:shipment-id:deliver"]){
    const code=deliveryHandoverCode(id,nonce);
    assert(matchesHandoverCode(id,nonce,code));
    assert(matchesHandoverCode(id,nonce,code.slice(0,3)+" "+code.slice(3)));
    assert(!matchesHandoverCode(id,nonce,code.slice(0,5)+((Number(code[5])+1)%10)));
    assert(!matchesHandoverCode(id,nonce,"abc"+code));
  }
  assert.equal(requiredOrderPhoto("PICKED_UP"),null);
  assert.equal(requiredOrderPhoto("DELIVERED"),null);
});
test("OTP formatting retains leading zero and localized six digits",()=>{
  assert.equal(normalizeHandoverCode(" ०१२-३४५ "),"012345");
  assert.equal(normalizeHandoverCode("୦୧୨ ୩୪୫"),"012345");
  assert.equal(normalizeHandoverCode("٠١٢٣٤٥"),"012345");
  assert.equal(normalizeHandoverCode("۰۱۲۳۴۵"),"012345");
});
