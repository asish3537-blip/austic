import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {kitchenOrderStage,kitchenWorkCounts,kitchenOrderLimit,sortKitchenOrders} from "../lib/mother-work-queue";
import {roadRouteRequest,roadRouteEstimate,routeEstimateFresh,ROAD_ROUTE_REFRESH_MS} from "../lib/road-route-estimate";
const o=(status:string,paymentStatus="CAPTURED",cod=false,scheduledFor="2027-01-01T07:00:00Z",id=status)=>({id,status,paymentStatus,cod,scheduledFor,quantity:2});
test("order work stages distinguish payment, acceptance, cooking and pickup without changing payment rules",()=>{
 assert.equal(kitchenOrderStage(o("ORDER_PLACED","PENDING")),"payment");
 assert.equal(kitchenOrderStage(o("ORDER_PLACED","PENDING",true)),"accept");
 assert.equal(kitchenOrderStage(o("CONFIRMED","PENDING")),"payment");
 assert.equal(kitchenOrderStage(o("CONFIRMED")),"prepare");
 assert.equal(kitchenOrderStage(o("PREPARING")),"prepare");
 assert.equal(kitchenOrderStage(o("READY_FOR_PICKUP")),"pickup");
 assert.equal(kitchenOrderStage(o("DELIVERY_ASSIGNED")),"pickup");
 assert.equal(kitchenOrderStage(o("OUT_FOR_DELIVERY")),"onway");
});
test("queue counts due and overdue only and sorts actionable orders before waiting",()=>{
 const orders=[o("ORDER_PLACED","PENDING"),o("DELIVERY_ASSIGNED"),o("PREPARING"),o("ORDER_PLACED","CAPTURED",false,"2026-12-31T07:00:00Z","a"),o("CONFIRMED","CAPTURED",false,"2027-01-02T07:00:00Z")];
 assert.deepEqual(kitchenWorkCounts(orders,"2027-01-01"),{accept:1,prepare:1,pickup:1,onway:0,payment:1,other:0});
 assert.equal(sortKitchenOrders(orders)[0].id,"a");
 assert.equal(sortKitchenOrders(orders).at(-1)?.paymentStatus,"PENDING");
 assert.equal(kitchenOrderLimit(null),30);assert.equal(kitchenOrderLimit("60"),60);assert.equal(kitchenOrderLimit("9999"),150);assert.equal(kitchenOrderLimit("-1"),30);
});
test("road requests use real traffic-aware routing and only the required fields",()=>{
 const rider={latitude:20.3,longitude:85.8},destination={latitude:20.31,longitude:85.81};
 const req=roadRouteRequest(rider,destination);
 assert.equal(req?.routingPreference,"TRAFFIC_AWARE");assert.equal(req?.travelMode,"DRIVING");assert.deepEqual(req?.fields,["path","durationMillis","distanceMeters"]);
 assert.equal(roadRouteRequest({...rider,latitude:100},destination),null);
 assert.equal(ROAD_ROUTE_REFRESH_MS,90_000);
});
test("ETA is derived from valid provider response, never guessed or retained as fresh indefinitely",()=>{
 const now=1_800_000_000_000;
 assert.deepEqual(roadRouteEstimate({durationMillis:901_000,distanceMeters:5320},now),{minutes:16,distanceKm:5.3,computedAt:now,arrivalAt:now+901_000});
 assert.equal(roadRouteEstimate({durationMillis:NaN,distanceMeters:10},now),null);
 assert.equal(roadRouteEstimate({durationMillis:-1,distanceMeters:10},now),null);
 assert.equal(roadRouteEstimate({durationMillis:10,distanceMeters:Infinity},now),null);
 assert.equal(roadRouteEstimate({},now),null);
 assert.equal(routeEstimateFresh(now,now+119_999),true);
 assert.equal(routeEstimateFresh(now,now+120_000),false);
});
test("maps require viewer selection and preserve live-leg privacy and existing role APIs",()=>{
 const map=readFileSync("components/live-delivery-map.tsx","utf8");
 const roads=readFileSync("components/google-road-map.tsx","utf8");
 const kitchen=readFileSync("components/mother-workspace.tsx","utf8");
 const route=readFileSync("app/api/marketplace/live-route/route.ts","utf8");
 assert.match(map,/roadChoice\?\.destination===destinationKey/);
 assert.match(map,/roadMode==="traffic"&&jsKey&&rider&&dropoff&&<GoogleRoadMap/);
 assert.match(roads,/document\.hidden\|\|pending/);
 assert.match(roads,/route\.createPolylines\(\)/);
 assert.match(kitchen,/openOrder===order\.id&&<div className="kitchen-pickup-panel"/);
 assert.match(kitchen,/popupOnly reminder items=\{operations\}/);
 assert.match(route,/liveDeliveryLeg\(/);
 assert.match(route,/private, no-store/);
});

test("promo artwork fades across whole card; playback buttons are not rendered",()=>{
 const css=readFileSync("app/workspace-postcards.css","utf8");
 const slides=readFileSync("components/market-highlights.tsx","utf8");
 assert.match(css,/\.pk-promo-visual\{inset:0!important;width:100%!important;max-width:none!important;\}/);
 assert.doesNotMatch(slides,/pk-carousel-rotation|trailingControl/);
 assert.doesNotMatch(readFileSync("components/hero-food-video.tsx","utf8"),/hero-video-toggle|createPortal|<button/);
 assert.match(css,/gap:20px!important/);
 assert.match(readFileSync("components/workspace-motion.tsx","utf8"),/localStorage.setItem/);
 assert.match(slides,/className="pk-arrow"/);
 assert.match(slides,/useCarouselRotation\(/);
});

test("publishing unlocks the menu form after success as well as failure",()=>{
 const component=readFileSync("components/mother-workspace.tsx","utf8");
 assert.match(component,/finally\s*\{\s*publishLock\.current=false;setBusyId\(""\)/);
});
