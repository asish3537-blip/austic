import test from "node:test";
import assert from "node:assert/strict";
import {queueOfferMail,eligibleCourierOfferMail,courierOfferEmailKey,courierOfferTitles} from "../lib/courier-offer-mail-policy";
const now=new Date("2026-12-28T09:00:00Z");
const rider={id:"rider",fleetKitchenId:null as string|null,isAvailable:true,serviceCity:"Bhubaneswar",serviceLatitude:20.3,serviceLongitude:85.8,serviceRadiusMeters:5000};
const delivery={agentId:null as string|null,acceptedAt:null as Date|null,kitchenOfferAgentId:null as string|null,kitchenOfferExpiresAt:null as Date|null};
const order={kitchenId:"k",ownFleet:false,paymentStatus:"CAPTURED",status:"READY_FOR_PICKUP",kitchen:{city:"Bhubaneswar",latitude:20.3,longitude:85.8},delivery};
test("email is queued only once for a captured unaccepted order",()=>{
 assert.equal(queueOfferMail("CAPTURED",null,false),true);
 assert.equal(queueOfferMail("PENDING",null,false),false);
 assert.equal(queueOfferMail("CAPTURED",now,false),false);
 assert.equal(queueOfferMail("CAPTURED",null,true),false);
 assert.equal(courierOfferTitles.length,2);
 assert.equal(courierOfferEmailKey("a","b"),"paustik-offer/a/b");
});
test("only active paid, unaccepted, in-range and not declined offers can be emailed",()=>{
 const eligible=(o=order,a=rider,declined=false)=>eligibleCourierOfferMail(o,a,declined,now);
 assert.equal(eligible(),true);assert.equal(eligible(order,rider,true),false);
 assert.equal(eligible({...order,paymentStatus:"PENDING"}),false);
 assert.equal(eligible({...order,status:"DELIVERED"}),false);
 assert.equal(eligible(order,{...rider,isAvailable:false}),false);
 assert.equal(eligible({...order,kitchen:{...order.kitchen,latitude:21.3}}),false);
 assert.equal(eligibleCourierOfferMail({...order,delivery:{...delivery,acceptedAt:now}},rider,false,now),false);
 assert.equal(eligibleCourierOfferMail({...order,delivery:{...delivery,agentId:"different"}},rider,false,now),false);
 assert.equal(eligibleCourierOfferMail({...order,delivery:{...delivery,agentId:rider.id}},rider,false,now),true);
});
test("private fleet and favourite rider restrictions survive rechecks",()=>{
 const expiry=new Date(now.getTime()+60000),pinned={...delivery,kitchenOfferAgentId:"rider",kitchenOfferExpiresAt:expiry};
 const own={...order,ownFleet:true,delivery:pinned};
 assert.equal(eligibleCourierOfferMail(own,rider,false,now),false);
 const kitchenRider={...rider,fleetKitchenId:"k"};
 assert.equal(eligibleCourierOfferMail(own,kitchenRider,false,now),true);
 assert.equal(eligibleCourierOfferMail(own,kitchenRider,false,new Date(expiry.getTime()+1)),false);
 assert.equal(eligibleCourierOfferMail(order,kitchenRider,false,now),false);
 assert.equal(eligibleCourierOfferMail({...order,delivery:pinned},{...rider,id:"another"},false,now),false);
});
