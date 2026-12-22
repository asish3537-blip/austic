import test from "node:test";
import assert from "node:assert/strict";
import {liveDeliveryLeg} from "../lib/live-delivery-privacy";
const now=Date.parse("2026-12-22T06:00:00Z"),updatedAt=new Date(now-1_000), pickupAt=new Date(now-60_000);
const kitchen={latitude:20.0,longitude:85.0}, home={latitude:20.03,longitude:85.03};
const fresh={latitude:20.012,longitude:85.012,accuracyMeters:10,updatedAt};
const customer:Parameters<typeof liveDeliveryLeg>[0]={audience:"CUSTOMER",optedAudience:"CUSTOMER",deliveryStatus:"OUT_FOR_DELIVERY",orderStatus:"OUT_FOR_DELIVERY",assigned:true,activeJobs:1,consent:true,pickupAt,fix:fresh,kitchen,destination:home};
test("customer receives only the live rider and own destination after rider left pickup geofence",()=>{
 const route=liveDeliveryLeg(customer,now);
 assert.deepEqual(route?.destination,home);assert.deepEqual(route?.rider,{latitude:fresh.latitude,longitude:fresh.longitude});
 assert.ok(!JSON.stringify(route).includes('"kitchen"'));
 for(const status of ["ASSIGNED","ACCEPTED","GOING_TO_PICKUP","PICKED_UP","DELIVERED","CANCELLED"])assert.equal(liveDeliveryLeg({...customer,deliveryStatus:status},now),null);
 assert.equal(liveDeliveryLeg({...customer,pickupAt:null},now),null);
 assert.equal(liveDeliveryLeg({...customer,fix:{...kitchen,updatedAt,accuracyMeters:10}},now),null);
 assert.equal(liveDeliveryLeg({...customer,kitchen:null},now),null);
});
test("mother sees rider only on pickup leg and only her kitchen destination",()=>{
 const mother={...customer,audience:"MOTHER" as const,optedAudience:"MOTHER",deliveryStatus:"GOING_TO_PICKUP",orderStatus:"DELIVERY_ASSIGNED",pickupAt:null,destination:kitchen};
 assert.deepEqual(liveDeliveryLeg(mother,now)?.destination,kitchen);
 for(const status of ["PICKED_UP","OUT_FOR_DELIVERY","DELIVERED","ACCEPTED"])assert.equal(liveDeliveryLeg({...mother,deliveryStatus:status},now),null);
 assert.equal(liveDeliveryLeg({...mother,optedAudience:"CUSTOMER"},now),null);
 assert.equal(liveDeliveryLeg({...mother,orderStatus:"OUT_FOR_DELIVERY"},now),null);
});
test("legacy consent, permission revocation, wrong assignment, other active jobs and stale GPS all block map",()=>{
 for(const patch of [{optedAudience:null},{consent:false},{assigned:false},{activeJobs:2},{orderStatus:"CANCELLED"},{fix:null},{fix:{...fresh,accuracyMeters:51}},{fix:{...fresh,updatedAt:new Date(now-121000)}},{fix:{...fresh,updatedAt:new Date(now+1)}},{fix:{...fresh,latitude:91}},{destination:null}])assert.equal(liveDeliveryLeg({...customer,...patch},now),null);
});
test("nearby reflects physical distance and accuracy, never a guessed ETA",()=>{
 const map=liveDeliveryLeg({...customer,fix:{...home,updatedAt,accuracyMeters:20}},now);
 assert.equal(map?.nearby,true);assert.equal(map?.distanceKm,0);
});
