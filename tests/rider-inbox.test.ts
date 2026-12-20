import test from "node:test";
import assert from "node:assert/strict";
import {dueSoon,nextOffer} from "../lib/rider-inbox";
import {orderContacts} from "../lib/order-calling";
const upcoming={orderId:"u",deliveryStatus:"UPCOMING",orderStatus:"ORDER_PLACED",isUpcoming:true,scheduledFor:"2026-12-18T07:00:00Z"};
const ready={...upcoming,orderId:"r",deliveryStatus:"ASSIGNED",orderStatus:"READY_FOR_PICKUP",isUpcoming:false};
test("returning riders see open jobs, ready beats upcoming, cleared jobs stop",()=>{
 const seen=new Set(["r","u"]);
 assert.equal(nextOffer([upcoming,ready],upcoming,undefined,seen,true,true),ready);
 assert.equal(nextOffer([ready],null,undefined,seen,true,true),ready);
 assert.equal(nextOffer([upcoming],null,undefined,new Set(),true,true),upcoming);
 assert.equal(nextOffer([ready],ready,undefined,seen,false,true),null);
 assert.equal(nextOffer([],ready,undefined,seen,true,true),null);
});
test("accepted jobs remind at the agreed time minus 50 minutes, excluding completed jobs",()=>{
 const accepted={...ready,deliveryStatus:"ACCEPTED"};
 const time=Date.parse(accepted.scheduledFor);
 assert.deepEqual(dueSoon([accepted],time-3000001),[]);
 assert.deepEqual(dueSoon([accepted,ready,{...accepted,deliveryStatus:"DELIVERED"}],time-3000000),[accepted]);
});
test("active kitchen calls prefer the delivery contact without changing sign-in",()=>{
 const user={id:"k",status:"ACTIVE",name:"Kitchen",phone:"+919876543201",deliveryPhone:"+919876543202",addresses:[]};
 const order={status:"CONFIRMED",address:{userId:"c",phone:"+919876543203"},customerId:"c",mother:{user},delivery:null};
 assert.equal(orderContacts(order,{id:"c",role:"CUSTOMER"})[0]?.phone,user.deliveryPhone);
 assert.deepEqual(orderContacts({...order,status:"DELIVERED"},{id:"c",role:"CUSTOMER"}),[]);
});

test("a planned 12:30 IST slot reminds at 11:40, with the 2 pm slot following at 1:10",()=>{
 const first={...upcoming,deliveryStatus:"PLANNED"};
 const second={...first,orderId:"b",scheduledFor:"2026-12-18T08:30:00Z"};
 const inbox=[second,first];
 assert.deepEqual(dueSoon(inbox,Date.parse("2026-12-18T11:39:59+05:30")),[]);
 assert.deepEqual(dueSoon(inbox,Date.parse("2026-12-18T11:40:00+05:30")),[first]);
 assert.deepEqual(dueSoon([second],Date.parse("2026-12-18T13:10:00+05:30")),[second]);
});
