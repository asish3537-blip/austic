import test from "node:test";
import assert from "node:assert/strict";
import {deliveryReleaseInput,releaseMode,readReleaseAudit} from "../lib/delivery-release-policy";
const prisma={delivery:{findUnique:async()=>({order:{customerId:"customer"}})},$transaction:async()=>null};
Object.assign(globalThis,{paustikPrisma:prisma});
const makeFixture=()=>{
  const order={id:"order",orderNumber:"PRACTICE-1",customerId:"customer",status:"DELIVERY_ASSIGNED",mother:{userId:"kitchen"},bulkDeliveryRequest:null as {id:string}|null};
  const delivery={id:"delivery",orderId:"order",agentId:"rider" as string|null,status:"ACCEPTED",pickupAt:null as Date|null,order};
  const events:{orderId:string;actorUserId:string;detail:string;createdAt:Date}[]=[];
  const notices:unknown[]=[],changes:Record<string,unknown>[]=[],locks:string[]=[];
  let approved=true,guard=true;
  const tx={
    $queryRaw:async(strings:TemplateStringsArray,...args:unknown[])=>{locks.push(args.map(String).join());return [];},
    delivery:{findUnique:async()=>delivery,updateMany:async({data}:{data:Record<string,unknown>})=>{if(!guard)return {count:0};changes.push(data);Object.assign(delivery,data);return {count:1};}},
    deliveryAgentProfile:{findFirst:async()=>approved?{id:"rider"}:null},
    orderEvent:{findFirst:async({where}:{where:{detail:{startsWith:string}}})=>events.find(e=>e.detail.startsWith(where.detail.startsWith))??null,create:async({data}:{data:Omit<(typeof events)[number],"createdAt">})=>{events.push({...data,createdAt:new Date()});}},
    order:{update:async({data}:{data:{status:string}})=>{order.status=data.status;}},
    courierOfferDecline:{upsert:async()=>({})},
    notification:{updateMany:async()=>({count:1}),createMany:async({data}:{data:unknown[]})=>{notices.push(...data);}},
    user:{findMany:async()=>[{id:"admin"}]},
  };
  return {order,delivery,tx,events,notices,changes,locks,deny:()=>{approved=false;},race:()=>{guard=false;}};
};
test("a rider must choose a known reason, and Other needs a real explanation",()=>{
  assert.equal(deliveryReleaseInput.safeParse({reason:"OTHER",note:" "}).success,false);
  assert.equal(deliveryReleaseInput.safeParse({reason:"OTHER",note:"Changed pickup route"}).success,true);
  assert.equal(deliveryReleaseInput.safeParse({reason:"free text"}).success,false);
  assert.equal(deliveryReleaseInput.safeParse({reason:"EMERGENCY",note:"a".repeat(241)}).success,false);
});
test("collected food and closed orders cannot be silently unassigned",()=>{
  assert.equal(releaseMode({status:"GOING_TO_PICKUP",pickupAt:null},"DELIVERY_ASSIGNED"),"RELEASE");
  assert.equal(releaseMode({status:"GOING_TO_PICKUP",pickupAt:new Date()},"PICKED_UP"),"SUPPORT");
  assert.equal(releaseMode({status:"PICKED_UP",pickupAt:null},"PICKED_UP"),"SUPPORT");
  assert.equal(releaseMode({status:"ACCEPTED",pickupAt:null},"CANCELLED"),"UNAVAILABLE");
});
test("before pickup release removes only the assignment, records a reason and is idempotent",async t=>{
  const f=makeFixture();
  t.mock.method(prisma,"$transaction",async(fn:(value:typeof f.tx)=>Promise<unknown>)=>fn(f.tx));
  const {releaseDelivery}=await import("../lib/delivery-release");
  const result=await releaseDelivery("delivery","rider-user","rider",{reason:"VEHICLE_BREAKDOWN",note:""});
  assert.equal(result.released,true);assert.equal(f.order.status,"READY_FOR_PICKUP");assert.equal(f.delivery.agentId,null);
  assert.deepEqual(f.locks,["customer","courier:rider","delivery:delivery"]);
  assert.equal(f.changes[0].handoverNonce,null);assert.equal(f.changes[0].estimatedPayout,null);assert.equal(f.changes[0].batchId,null);
  assert.match(String(f.changes[0].trackingReference),/^PS-/);
  assert.equal(readReleaseAudit(f.events[0].detail)?.reason,"VEHICLE_BREAKDOWN");
  assert.equal(f.notices.length,4);
  const again=await releaseDelivery("delivery","rider-user","rider",{reason:"VEHICLE_BREAKDOWN",note:""});
  assert.equal(again.replayed,true);assert.equal(f.events.length,1);assert.equal(f.notices.length,4);
  // No payment, stock, wallet, payout or customer-booking mutation methods exist on this fixture.
});
test("wrong rider, revoked approval, terminal status and concurrent changes are rejected",async t=>{
  const {releaseDelivery}=await import("../lib/delivery-release");
  for(const mode of ["owner","approval","terminal","race"]){
    const f=makeFixture();
    if(mode==="owner")f.delivery.agentId="another";if(mode==="approval")f.deny();if(mode==="terminal")f.order.status="DELIVERED";if(mode==="race")f.race();
    t.mock.method(prisma,"$transaction",async(fn:(value:typeof f.tx)=>Promise<unknown>)=>fn(f.tx));
    await assert.rejects(releaseDelivery("delivery","rider-user","rider",{reason:"EMERGENCY",note:""}));
    assert.equal(f.events.length,0);assert.equal(f.changes.length,0);
  }
});
test("picked-up and arranged bulk jobs request audited support without changing assignment or payment",async t=>{
  const {releaseDelivery}=await import("../lib/delivery-release");
  for(const bulk of [false,true]){
    const f=makeFixture();if(bulk)f.order.bulkDeliveryRequest={id:"bulk"};else{f.delivery.status="PICKED_UP";f.delivery.pickupAt=new Date();f.order.status="PICKED_UP";}
    t.mock.method(prisma,"$transaction",async(fn:(value:typeof f.tx)=>Promise<unknown>)=>fn(f.tx));
    const result=await releaseDelivery("delivery","rider-user","rider",{reason:"EMERGENCY",note:""});
    assert.equal(result.released,false);assert.equal(result.supportRequired,true);assert.equal(f.delivery.agentId,"rider");assert.equal(f.changes.length,0);
    assert.equal(readReleaseAudit(f.events[0].detail)?.supportRequired,true);
    assert.equal((await releaseDelivery("delivery","rider-user","rider",{reason:"EMERGENCY",note:""})).replayed,true);assert.equal(f.events.length,1);
  }
});
