import test from "node:test";
import assert from "node:assert/strict";
import {whatsappSupportReply} from "../lib/whatsapp-support-replies";

test("common questions link to the appropriate signed-in Paustik workflow",()=>{
  assert.match(whatsappSupportReply("Track my order")??"",/paustik\.in\/customer\/orders/);
  assert.match(whatsappSupportReply("How can I send a parcel?")??"",/paustik\.in\/asap/);
  assert.match(whatsappSupportReply("School tiffin")??"",/paustik\.in\/scoofoo/);
  assert.match(whatsappSupportReply("اشتراك")??"",/automated helper/);
});
test("help does not echo sensitive data, and stop keywords receive no reply",()=>{
  assert.doesNotMatch(whatsappSupportReply("my OTP is 123456")??"",/123456/);
  assert.match(whatsappSupportReply("human please")??"",/person to help/);
  assert.equal(whatsappSupportReply(" STOP "),null);
});
