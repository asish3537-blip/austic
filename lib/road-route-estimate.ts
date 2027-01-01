import {validMapPoint,type MapPoint} from "./google-maps";
export const ROAD_ROUTE_REFRESH_MS=90_000;
export const ROAD_ROUTE_STALE_MS=120_000;
export function roadRouteRequest(rider:MapPoint,destination:MapPoint){
 if(!validMapPoint(rider)||!validMapPoint(destination))return null;
 return {origin:{lat:rider.latitude,lng:rider.longitude},destination:{lat:destination.latitude,lng:destination.longitude},travelMode:"DRIVING",routingPreference:"TRAFFIC_AWARE",fields:["path","durationMillis","distanceMeters"]} as const;
}
export function roadRouteEstimate(route:{durationMillis?:number;distanceMeters?:number},now=Date.now()){
 const duration=route.durationMillis,metres=route.distanceMeters;
 if(typeof duration!=="number"||!Number.isFinite(duration)||duration<0||duration>24*60*60*1000||typeof metres!=="number"||!Number.isFinite(metres)||metres<0||!Number.isFinite(now))return null;
 return {minutes:Math.max(1,Math.ceil(duration/60_000)),distanceKm:Math.round(metres/100)/10,computedAt:now,arrivalAt:now+duration};
}
export function routeEstimateFresh(computedAt:number,now=Date.now()){
 return Number.isFinite(computedAt)&&now>=computedAt&&now-computedAt<ROAD_ROUTE_STALE_MS;
}
