import test from "node:test";
import assert from "node:assert/strict";
import { isDeliveryNearby } from "../lib/delivery-proximity";
import { pushPayload } from "../lib/push-rules";
import { canWriteOrderNote, orderNoteInput, readOrderNotes, visibleOrderNotes } from "../lib/order-notes";

test("a nearby alert accounts for GPS accuracy and has no private payload", () => {
  const dropoff = {latitude:20.3,longitude:85.8};
  assert.equal(isDeliveryNearby({...dropoff,accuracyMeters:15},dropoff),true);
  assert.equal(isDeliveryNearby({latitude:20.3025,longitude:85.8,accuracyMeters:40},dropoff),false);
  assert.equal(isDeliveryNearby({...dropoff,accuracyMeters:51},dropoff),false);
  assert.deepEqual(JSON.parse(pushPayload("practice",false,false,true)),{
    event:"delivery-nearby",title:"Paustik update",body:"Open Paustik to see your latest account update.",tag:"paustik-practice",url:"/notifications",
  });
});

test("private order notes are limited to the role and stage that need them", () => {
  const previous = readOrderNotes("Older order details");
  const notes = {...previous,cooking:"Less spicy",delivery:"Use lobby",handover:"Meet in lobby" as const,kitchen:"Thank you",allowCall:true};
  assert.deepEqual(visibleOrderNotes(notes,"DELIVERY_AGENT"),{delivery:"Use lobby",handover:"Meet in lobby"});
  assert.deepEqual(visibleOrderNotes(notes,"MOTHER"),{cooking:"Less spicy",kitchen:"Thank you"});
  assert.equal(canWriteOrderNote("CUSTOMER","PREPARING","cooking"),false);
  assert.equal(canWriteOrderNote("CUSTOMER","OUT_FOR_DELIVERY","contact"),true);
  assert.equal(canWriteOrderNote("DELIVERY_AGENT","OUT_FOR_DELIVERY","delivery"),false);
  assert.equal(canWriteOrderNote("MOTHER","DELIVERED","kitchen"),false);
  assert.equal(orderNoteInput.safeParse({channel:"delivery",text:"",handover:"Meet downstairs"}).success,true);
  assert.equal(orderNoteInput.safeParse({channel:"cooking",text:"x".repeat(241)}).success,false);
});
