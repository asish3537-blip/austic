import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {deviceNoticeCopy,deviceNoticePath,deviceOperationPath} from "../lib/device-notification";
const id="11111111-1111-4111-8111-111111111111";
const event={kind:"ORDER",title:"Meal paid",body:"Private order ₹450 · 123 Main Street · OTP 123456",entityId:id};
test("customer device alert identifies the order event, never copies private details",()=>{
 const copy=deviceNoticeCopy(event,"CUSTOMER","en");assert.match(copy.title,/Your order has been placed/);
 for(const locale of ["en","hi","or"]){const text=JSON.stringify(deviceNoticeCopy(event,"CUSTOMER",locale));assert(!/450|Main Street|123456|Private order/.test(text));}
 assert.notEqual(deviceNoticeCopy(event,"CUSTOMER","hi").title,copy.title);
 assert.match(deviceNoticeCopy({...event,title:"Order preparing"},"CUSTOMER","en").title,/being prepared/);
 assert.match(deviceNoticeCopy({...event,kind:"DELIVERY",title:"Delivery update",body:"PS-123 · out for delivery"},"CUSTOMER","en").title,/on the way/);
});
test("device click destinations use strict UUIDs and known operations",()=>{
 assert.equal(deviceNoticePath(id),"/notifications/open/"+id);
 for(const input of ["https://evil.test",id+"?next=evil",id+"/other","../account"])assert.equal(deviceNoticePath(input),null);
 assert.equal(deviceOperationPath({...event,title:"Meal request"},"MOTHER"),"/mother/dashboard#meal-review");
 assert.equal(deviceOperationPath({...event,title:"Kitchen accepted"},"CUSTOMER"),"/customer/cart#meal-review");
 assert.equal(deviceOperationPath({...event,kind:"DELIVERY",title:"ASAP delivery offer"},"DELIVERY_AGENT"),"/delivery/dashboard#asap-deliveries");
 assert.equal(deviceOperationPath(event,"CUSTOMER"),null);
});
test("preview and click route both recheck current recipient and central order ownership",()=>{
 const route=readFileSync("app/api/notifications/device/route.ts","utf8"),click=readFileSync("app/(protected)/notifications/open/[id]/page.tsx","utf8");
 for(const src of [route,click])assert.match(src,/where:\{id,userId:user.id,kind:\{in:deviceNotificationKinds\}/);
 assert.match(route,/private, no-store/);assert.match(route,/status!=="ACTIVE"/);assert.match(click,/getCurrentUser\(\)/);assert.match(click,/notificationDestinations\(user,\[notice\]\)/);assert.match(click,/customerId:user.id/);
});
