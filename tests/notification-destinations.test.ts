import test from "node:test";
import assert from "node:assert/strict";
import {notificationTarget,orderUpdatePath,safeOrderReturn} from "../lib/notification-target";
import {brandedEmail} from "../lib/branded-email";
const id="11111111-1111-4111-8111-111111111111",deliveryId="22222222-2222-4222-8222-222222222222";
const order={id,orderNumber:"PRACTICE-1",status:"READY_FOR_PICKUP",deliveryId};
test("rider updates distinguish an available offer, accepted job and stale assignment",()=>{
  assert.equal(notificationTarget("DELIVERY_AGENT",{...order,offeredToRider:true}).action,"VIEW_OFFER");
  const target=notificationTarget("DELIVERY_AGENT",{...order,assignedToRider:true});assert.equal(target.action,"VIEW_DELIVERY");assert.match(target.href,new RegExp("#job-"+deliveryId));
  assert.equal(notificationTarget("DELIVERY_AGENT",order).href,"/delivery/dashboard#delivery-jobs");
  assert.equal(notificationTarget("DELIVERY_AGENT",{...order,status:"DELIVERED",assignedToRider:true}).action,"VIEW_UPDATES");
  assert.equal(notificationTarget("DELIVERY_AGENT",{...order,status:"PREPARING",offeredToRider:true}).action,"VIEW_SCHEDULE");
});
test("customer and kitchen deep links enter the ownership-checked resolver, admin uses exact order search",()=>{
  assert.equal(notificationTarget("CUSTOMER",order).href,orderUpdatePath(id));assert.equal(notificationTarget("MOTHER",order).href,orderUpdatePath(id));
  assert.equal(notificationTarget("ADMIN",order).href,"/admin/orders?q=PRACTICE-1");
  for(const invalid of ["https://evil.example","//evil.example","/\\evil.example",orderUpdatePath(id)+"?next=evil",orderUpdatePath(id)+"#foreign",123,null])assert.equal(safeOrderReturn(invalid),null);
  assert.equal(safeOrderReturn(orderUpdatePath(id)),orderUpdatePath(id));
});
test("transactional email escapes content and rejects off-site or ambiguous destinations",()=>{
  const message={title:"<Kitchen>",category:"Update",intro:"& test",action:"View order",path:orderUpdatePath(id),note:"Only at handover"};
  for(const path of ["//evil.example","/\\evil.example","/\nevil.example","/\tevil.example"])assert.throws(()=>brandedEmail({...message,path}));
  const mail=brandedEmail(message);assert.match(mail.html,/&lt;Kitchen&gt;/);assert.match(mail.html,/paustikdelivery@gmail.com/);assert.match(mail.text,/help#ordering-policies/);assert.match(mail.text,/All rights reserved/);
  assert.match(brandedEmail({...message,language:"or"}).html,/lang="or"/);
});
