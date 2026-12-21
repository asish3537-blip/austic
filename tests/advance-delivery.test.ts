import {test} from "node:test";
import assert from "node:assert/strict";
import {DEFAULT_DISPATCH} from "../lib/dispatch-rules";
import {incoming} from "../components/delivery-chime";

test("spoken alerts identify the type of job",()=>{
 assert.deepEqual(Object.values(incoming),["Incoming Paustik delivery","Incoming Paustik kitchen order","Incoming ASAP delivery","Incoming home product delivery","Incoming ScooFoo tiffin delivery"]);
});

test("advance acceptance reserves one rider, does not start pickup, and rejects a lost race",async()=>{
 const place={latitude:20.2,longitude:85.8};
 let saved: {agentId:string;acceptedAt:Date;status:string}|null=null;
 let events=0;
 const tx={
  $queryRaw:async()=>[],
  user:{findUniqueOrThrow:async({where}:{where:{id:string}})=>({id:where.id,identityOwnerId:null}),findMany:async({where}:{where:{OR:{id?:string;identityOwnerId?:string}[]}})=>[{id:where.OR[0].id,motherProfile:null}]},
  deliveryAgentProfile:{findFirst:async()=>({isAvailable:true,serviceLatitude:20.2,serviceLongitude:85.8,serviceRadiusMeters:5000,mealCapacity:6})},
  order:{findFirst:async()=>({delivery:saved,id:"o",customerId:"c",scheduledFor:new Date(Date.now()+86400000),kitchen:place,address:place,items:[{quantity:1}],status:"ORDER_PLACED"})},
  delivery:{findMany:async()=>[],createMany:async({data}:{data:NonNullable<typeof saved>[]})=>{
   if(saved)return {count:0};
   saved=data[0];assert.equal(saved.status,"ASSIGNED");assert.ok(saved.acceptedAt);return {count:1};
  }},
  orderEvent:{create:async()=>{events++;}},notification:{createMany:async()=>{}}
 };
 Object.assign(globalThis,{paustikPrisma:{order:{findUnique:async()=>({customerId:"c"})},$transaction:async(f:(t:typeof tx)=>Promise<void>)=>f(tx)}});
 const {reserveDelivery}=await import("../lib/advance-delivery");
 const reserve=(id:string)=>reserveDelivery("o",id,id,DEFAULT_DISPATCH);
 const results=await Promise.allSettled([reserve("a"),reserve("b")]);
 assert.deepEqual(results.map(r=>r.status),["fulfilled","rejected"]);
 await reserve("a");
 await assert.rejects(reserve("b"),/offer changed/);
 assert.equal(events,1);
});
