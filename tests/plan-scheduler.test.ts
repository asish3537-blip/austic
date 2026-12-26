import test from "node:test";
import assert from "node:assert/strict";

test("offline ticks catch up ten paid orders, retry a failed commit and reuse one IST day summary",async t=>{
 const now=new Date("2026-12-28T09:15:00+05:30");
 const scheduledFor=new Date("2026-12-28T12:30:00+05:30");
 const rows=Array.from({length:10},(_,i)=>({id:"o"+i,customerId:"c"+i,scheduledFor,mother:{userId:"k"},delivery:{agentId:"assigned"},policySnapshot:{},items:[{quantity:1}]}));
 let digest:{body:string;id:string;readAt:null}|null=null;
 let attempts=0,creates=0,changes=0;
 const db={
  order:{findMany:async({where}:{where:{paymentStatus:unknown;scheduledFor?:{lte:Date;gt:Date}}})=>{
   if(!where.scheduledFor)return [];
   assert.equal(where.paymentStatus,"CAPTURED");
   return rows.filter(r=>r.scheduledFor>where.scheduledFor!.gt && r.scheduledFor<=where.scheduledFor!.lte);
  }},
  $queryRaw:async()=>[],
  $transaction:async(fn:(tx:unknown)=>Promise<unknown>)=>fn(db),
  notification:{
   findFirst:async()=>digest,
   create:async({data}:{data:{body:string;kind:string;userId:string}})=>{
    if(!attempts++)throw Error("interrupted");
    assert.equal(data.userId,"k");assert.equal(data.kind,"KITCHEN_DAY");
    digest={...data,id:"summary",readAt:null};creates++;
   },
   update:async({data}:{data:{body:string}})=>{changes++;Object.assign(digest!,data)}
  }
 };
 const original=Reflect.get(globalThis,"paustikPrisma");
 Object.assign(globalThis,{paustikPrisma:db});
 const key=process.env.WEB_PUSH_PRIVATE_KEY;
 delete process.env.WEB_PUSH_PRIVATE_KEY;
 t.after(()=>{Object.assign(globalThis,{paustikPrisma:original});if(key)process.env.WEB_PUSH_PRIVATE_KEY=key});
 const {processWeeklyMealDeadlines:tick}=await import("../lib/weekly-meal-deadlines");
 await tick(new Date("2026-12-28T08:29:00+05:30"));assert.equal(attempts,0);
 await assert.rejects(tick(now),/interrupted/);
 await tick(now);await tick(now);assert.equal(creates,1);assert.equal(changes,0);
 rows.pop();await tick(now);assert.equal(changes,1);assert.equal(creates,1);
});
