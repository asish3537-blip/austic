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

import {applyOrderNote} from "../lib/order-notes";
test("one optional customer save updates all selected instructions and counts once",()=>{
 const current=readOrderNotes(null);
 const input=orderNoteInput.parse({channel:"customer",cooking:" Less spicy ",delivery:"Call on arrival",handover:"Meet in lobby"});
 const result=applyOrderNote(current,"CUSTOMER","ORDER_PLACED",input);
 assert(result.ok);
 assert(result.changed);
 assert.equal(result.notes.customerNotesSent,1);
 assert.equal(result.notes.cooking,"Less spicy");
 assert.equal(result.notes.delivery,"Call on arrival");
 assert.equal(result.notes.handover,"Meet in lobby");
 assert.equal(result.notes.allowCall,undefined);
 const repeat=applyOrderNote(result.notes,"CUSTOMER","ORDER_PLACED",input);
 assert(repeat.ok&&!repeat.changed);
 assert.equal(repeat.notes.customerNotesSent,1);
 assert.deepEqual(visibleOrderNotes(result.notes,"MOTHER"),{cooking:"Less spicy",kitchen:undefined});
 assert.deepEqual(visibleOrderNotes(result.notes,"DELIVERY_AGENT"),{delivery:"Call on arrival",handover:"Meet in lobby"});
});
test("combined notes preserve saved fields, reject late cooking edits, and do not require a note",()=>{
 const current={...readOrderNotes(null),cooking:"No chilli",customerNotesSent:1};
 const result=applyOrderNote(current,"CUSTOMER","OUT_FOR_DELIVERY",orderNoteInput.parse({channel:"customer",handover:"Leave at door"}));
 assert(result.ok);assert.equal(result.notes.cooking,"No chilli");assert.equal(result.notes.handover,"Leave at door");assert.equal(result.notes.customerNotesSent,2);
 assert.equal(applyOrderNote(current,"CUSTOMER","PREPARING",orderNoteInput.parse({channel:"customer",cooking:"Change",delivery:"At door"})).ok,false);
 assert.equal(applyOrderNote(current,"MOTHER","PREPARING",orderNoteInput.parse({channel:"customer",delivery:"At door"})).ok,false);
 assert.equal(applyOrderNote(result.notes,"CUSTOMER","OUT_FOR_DELIVERY",orderNoteInput.parse({channel:"customer",delivery:"Changed"})).ok,false);
 assert.equal(applyOrderNote(current,"CUSTOMER","ORDER_PLACED",orderNoteInput.parse({channel:"customer"})).ok,false);
 assert.equal(orderNoteInput.safeParse({channel:"customer",cooking:"x".repeat(241)}).success,false);
 assert.equal(orderNoteInput.safeParse({channel:"customer",handover:"Unrecognized option"}).success,false);
});

test("nearby notification deep link contains only an opaque order reference",()=>{
 const id="2dc88d77-cc7f-4d13-a579-c060370a2928";
 assert.equal(JSON.parse(pushPayload("notice",false,false,true,id)).url,"/order-updates/"+id);
 assert.equal(JSON.parse(pushPayload("notice",false,false,true,"https://evil.test")).url,"/notifications");
 assert.equal(JSON.parse(pushPayload("notice",false,false,false,id)).url,"/notifications");
});
