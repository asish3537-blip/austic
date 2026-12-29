import {registerHooks} from "node:module";
import test from "node:test";
import assert from "node:assert/strict";

test("confirming a saved unpinned address is consented, owned and keeps historic address coordinates",async()=>{
 const id="00000000-0000-4000-8000-000000000001", newId="00000000-0000-4000-8000-000000000002";
 const address={id,userId:"customer",label:"Home",recipientName:"Fixture",phone:"0000000000",addressLine1:"Fixture address",addressLine2:null,locality:"Badagada",city:"Bhubaneswar",pinCode:"751018",latitude:null as number|null,longitude:null as number|null,isDefault:true};
 const writes:unknown[]=[];
 const tx={$queryRaw:async()=>[],address:{findFirst:async({where}:{where:{id:string;userId:string}})=>where.id===id&&where.userId==="customer"?address:null,findMany:async()=>[address],updateMany:async(v:unknown)=>{writes.push(v);},update:async(v:unknown)=>{writes.push(v);},create:async(v:unknown)=>{writes.push(v);return {id:newId};}}};
 const hooks=registerHooks({resolve(name,ctx,next){
  if(name==="@/lib/auth")return {url:'data:text/javascript,export async function getCurrentUser(){return {id:"customer",role:"CUSTOMER",status:"ACTIVE"}}',shortCircuit:true};
  return next(name,ctx);
 }});
 Object.assign(globalThis,{paustikPrisma:{$transaction:async(fn:(t:typeof tx)=>Promise<unknown>)=>fn(tx)}});
 try{
  const {POST}=await import("../app/api/customer/address/location/route");
  const request=(data:unknown)=>new Request("https://example.invalid/api/customer/address/location",{method:"POST",headers:{Origin:"https://example.invalid"},body:JSON.stringify(data)});
  const input={addressId:id,latitude:20.25,longitude:85.85,consent:true};
  assert.equal((await POST(request({...input,consent:false}))).status,400);
  assert.equal((await POST(request({...input,addressId:newId}))).status,404);
  assert.equal(writes.length,0);
  const response=await POST(request(input));assert.equal(response.status,200);assert.equal((await response.json()).addressId,newId);
  assert.deepEqual(writes[0],{where:{userId:"customer",isDefault:true},data:{isDefault:false}});
  assert.deepEqual(writes[1],{data:{userId:address.userId,label:address.label,recipientName:address.recipientName,phone:address.phone,addressLine1:address.addressLine1,addressLine2:null,locality:address.locality,city:address.city,pinCode:address.pinCode,isDefault:true,latitude:input.latitude,longitude:input.longitude},select:{id:true}});
  assert.equal(address.latitude,null);
  // A pinned address can be corrected only with explicit opt-in. Existing
  // order references retain the original coordinates and customer ownership.
  address.latitude=20.4; address.longitude=85.85;writes.length=0;
  assert.equal((await (await POST(request(input))).json()).addressId,id);
  assert.equal(writes.length,0);
  assert.equal((await POST(request({...input,replacePin:true,addressId:newId}))).status,404);
  assert.equal((await POST(request({...input,replacePin:true,addressId:undefined}))).status,400);
  const corrected=await POST(request({...input,replacePin:true}));
  assert.equal(corrected.status,200);assert.equal((await corrected.json()).addressId,newId);
  assert.equal(address.latitude,20.4);
  assert.deepEqual(writes[1],{data:{userId:address.userId,label:address.label,recipientName:address.recipientName,phone:address.phone,addressLine1:address.addressLine1,addressLine2:null,locality:address.locality,city:address.city,pinCode:address.pinCode,isDefault:true,latitude:input.latitude,longitude:input.longitude},select:{id:true}});
 }finally{hooks.deregister();Reflect.deleteProperty(globalThis,"paustikPrisma");}
});
