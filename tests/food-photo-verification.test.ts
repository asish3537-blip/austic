import {test} from "node:test";
import assert from "node:assert/strict";
import {photoMatchStatus,productPhotoFingerprint,verifyFoodPhoto} from "../lib/food-photo-verification";
import {canUploadOrderPhoto,requiredOrderPhoto,orderPhotoWhere} from "../lib/order-photo-policy";

test("only high-confidence matches without private details receive the badge",()=>{
 assert.equal(photoMatchStatus('{"match":true,"confidence":"HIGH","privateDetails":false}'),"VERIFIED");
 for(const raw of ['{"match":true,"confidence":"LOW","privateDetails":false}','{"match":false,"confidence":"HIGH","privateDetails":false}','{"match":true,"confidence":"HIGH","privateDetails":true}','{"match":true,"confidence":"HIGH"}','invalid','null']){
  assert.equal(photoMatchStatus(raw),"UNVERIFIED");
 }
});
test("photo fingerprint changes with the image, listing name, description or category",()=>{
 const a="data:image/png;base64,AAAA",b="data:image/png;base64,BBBB";
 const hash=productPhotoFingerprint(a,"Sattu","SATTU","Fresh");
 assert.ok(hash);
 for(const changed of [productPhotoFingerprint(b,"Sattu","SATTU","Fresh"),productPhotoFingerprint(a,"Ladoo","SATTU","Fresh"),productPhotoFingerprint(a,"Sattu","SWEETS","Fresh"),productPhotoFingerprint(a,"Sattu","SATTU","Old")])assert.notEqual(hash,changed);
 assert.equal(productPhotoFingerprint(null,"Sattu","SATTU","Fresh"),null);
});
test("verification disabled fails closed without making a paid request",async()=>{
 const previous=process.env.PAUSTIK_PHOTO_VERIFICATION_ENABLED;
 process.env.PAUSTIK_PHOTO_VERIFICATION_ENABLED="0";
 try{assert.equal(await verifyFoodPhoto("data:image/png;base64,AAAA",{kind:"product",name:"Sattu",category:"SATTU"}),"UNVERIFIED");}
 finally{if(previous===undefined)delete process.env.PAUSTIK_PHOTO_VERIFICATION_ENABLED;else process.env.PAUSTIK_PHOTO_VERIFICATION_ENABLED=previous;}
});
test("mandatory photos are tied to the exact handover step and permitted role",()=>{
 assert.equal(requiredOrderPhoto("PICKED_UP"),"HANDOVER");assert.equal(requiredOrderPhoto("DELIVERED"),"DELIVERY");
 assert.equal(requiredOrderPhoto("GOING_TO_PICKUP"),null);assert.equal(requiredOrderPhoto("OUT_FOR_DELIVERY"),null);
 assert(canUploadOrderPhoto("DELIVERY","OUT_FOR_DELIVERY",true,"DELIVERY_AGENT","OUT_FOR_DELIVERY"));
 for(const role of ["MOTHER","CUSTOMER","ADMIN"])assert(!canUploadOrderPhoto("DELIVERY","OUT_FOR_DELIVERY",true,role,"OUT_FOR_DELIVERY"));
 assert(!canUploadOrderPhoto("DELIVERY","OUT_FOR_DELIVERY",false,"DELIVERY_AGENT","OUT_FOR_DELIVERY"));
 assert(!canUploadOrderPhoto("DELIVERY","PICKED_UP",true,"DELIVERY_AGENT","PICKED_UP"));
 assert(!canUploadOrderPhoto("DELIVERY","DELIVERED",true,"DELIVERY_AGENT","DELIVERED"));
 assert(!canUploadOrderPhoto("HANDOVER","READY_FOR_PICKUP",true,"DELIVERY_AGENT","GOING_TO_PICKUP"));
 assert.notDeepEqual(orderPhotoWhere({kitchenId:"k",orderNumber:"P1"},"DELIVERY"),orderPhotoWhere({kitchenId:"k",orderNumber:"P1"},"HANDOVER"));
});
import {serviceLabel} from "../lib/service-labels";
test("all legacy storefront labels resolve to the new Paustik Food Store brand",()=>{
 for(const label of ["Homemade foods","Homemade Foods","Homemade products","Homemade Products","Paustik Food Store"]){
  assert.equal(serviceLabel(label,"en"),"Paustik Food Store");
  assert.equal(serviceLabel(label,"hi"),"पौष्टिक फूड स्टोर");
  assert.equal(serviceLabel(label,"or"),"ପୌଷ୍ଟିକ ଫୁଡ୍ ଷ୍ଟୋର୍");
 }
});
