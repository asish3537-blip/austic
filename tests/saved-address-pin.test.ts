import test from "node:test";
import assert from "node:assert/strict";
import {customerDeliveryAddress,reusableSavedPin,sameSavedPlace} from "../lib/saved-address-pin";
import type {Address, Prisma} from "../app/generated/prisma/client";

const base={id:"default",userId:"customer",addressLine1:"12 Garden Avenue",addressLine2:null,locality:"Test Block",city:"Bhubaneswar",pinCode:"751001",latitude:null,longitude:null,isDefault:true,updatedAt:new Date(0)};
const prior={...base,id:"prior",isDefault:false,latitude:20.3,longitude:85.8,updatedAt:new Date(1)};
test("recover a pin from the same full saved address and account only",()=>{
 assert.equal(reusableSavedPin(base,"customer",[prior]),prior);
 assert.equal(reusableSavedPin({...base,addressLine1:" 12 garden avenue, "},"customer",[prior]),prior);
 assert.equal(reusableSavedPin({...base,addressLine1:"13 Garden Avenue"},"customer",[prior]),null);
 assert.equal(reusableSavedPin({...base,addressLine2:"Apartment 2"},"customer",[prior]),null);
 assert.equal(reusableSavedPin({...base,pinCode:"751002"},"customer",[prior]),null);
 assert.equal(reusableSavedPin(base,"customer",[{...prior,userId:"other"}]),null);
 assert.equal(reusableSavedPin(base,"customer",[{...prior,latitude:null}]),null);
 assert.equal(reusableSavedPin(base,"customer",[prior,{...prior,id:"conflict",latitude:21}]),null);
 assert.equal(reusableSavedPin(base,"customer",[prior,{...prior,id:"nearby",latitude:20.30001}]),prior);
 assert.equal(sameSavedPlace({...base,pinCode:"788888",locality:"Test Locality"},{...base,pinCode:"788888",locality:"Test Locality"}),false);
});

test("default selection retains its address ID, read is nonmutating, checkout persists matching pin",async()=>{
 let saved=false,lookups=0;
 const db={address:{
  findFirst:async({where}: {where:{userId:string;id?:string}})=>{assert.equal(where.userId,"customer");return where.id==="missing"?null:saved?{...base,latitude:prior.latitude,longitude:prior.longitude}:base},
  findMany:async()=>{lookups++;return [prior]},
  updateMany:async({where,data}:{where:{id:string;userId:string;updatedAt:Date};data:{latitude:number;longitude:number}})=>{assert.equal(where.id,base.id);assert.equal(where.userId,base.userId);assert.equal(where.updatedAt,base.updatedAt);assert.equal(data.latitude,prior.latitude);assert.equal(data.longitude,prior.longitude);saved=true;return{count:1}}
 }} as unknown as Pick<Prisma.TransactionClient,"address">;
 const read=await customerDeliveryAddress("customer",undefined,false,db);
 assert.equal(read?.id,base.id);assert.equal(Number(read?.latitude),prior.latitude);assert.equal(saved,false);
 const checkout=await customerDeliveryAddress("customer",undefined,true,db);
 assert.equal(checkout?.id,base.id);assert.equal(saved,true);
 await customerDeliveryAddress("customer",undefined,true,db);
 assert.equal(lookups,2,"already pinned default should not require historical lookup");
 assert.equal(await customerDeliveryAddress("customer","missing",true,db),null,"do not silently switch addresses");
});

test("a concurrent location update is never overwritten",async()=>{
 const updated={...base,latitude:20.4,longitude:85.7} as unknown as Address;
 let reads=0;
 const db={address:{findFirst:async()=>++reads===1?base:updated,findMany:async()=>[prior],updateMany:async()=>({count:0})}} as unknown as Pick<Prisma.TransactionClient,"address">;
 assert.equal(await customerDeliveryAddress("customer",undefined,true,db),updated);
});
