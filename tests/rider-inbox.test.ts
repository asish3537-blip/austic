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
test("accepted jobs remind at the agreed time minus 15 minutes, excluding completed jobs",()=>{
 const accepted={...ready,deliveryStatus:"ACCEPTED"};
 const time=Date.parse(accepted.scheduledFor);
 assert.deepEqual(dueSoon([accepted],time-900001),[]);
 assert.deepEqual(dueSoon([accepted,ready,{...accepted,deliveryStatus:"DELIVERED"}],time-900000),[accepted]);
});
test("active kitchen calls prefer the delivery contact without changing sign-in",()=>{
 const user={id:"k",status:"ACTIVE",name:"Kitchen",phone:"+919876543201",deliveryPhone:"+919876543202",addresses:[]};
 const order={status:"CONFIRMED",address:{userId:"c",phone:"+919876543203"},customerId:"c",mother:{user},delivery:null};
 assert.equal(orderContacts(order,{id:"c",role:"CUSTOMER"})[0]?.phone,user.deliveryPhone);
 assert.deepEqual(orderContacts({...order,status:"DELIVERED"},{id:"c",role:"CUSTOMER"}),[]);
});
