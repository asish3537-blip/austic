import test from "node:test";
import assert from "node:assert/strict";
import {acceptsPhotoKey,photoKey} from "../lib/asap-evidence";
import {translated} from "../lib/ui-translations";

const row={id:"a",status:"ACCEPTED",handoverNonce:"local fixture",updatedAt:new Date(0)};
test("recipient link is shipment-specific and stops on cancellation",()=>{
  const key=photoKey(row)!;
  assert(acceptsPhotoKey({...row,status:"PICKED_UP"},key));
  assert(!acceptsPhotoKey({...row,id:"b"},key));
  assert(!acceptsPhotoKey(row,"000000"));
  for(const status of ["OFFERED","CANCELLED"])assert(!acceptsPhotoKey({...row,status},key));
});
test("delivery photos expire for the recipient exactly one day after completion",()=>{
  const delivered={...row,status:"DELIVERED"};
  assert(acceptsPhotoKey(delivered,photoKey(row)!,86399999));
  assert(!acceptsPhotoKey(delivered,photoKey(row)!,86400000));
});
test("account, demo and parcel prompts resolve in both regional languages",()=>{
  for(const key of ["Use email and password","Verify this mobile number","Email reset link","Show test code","Sign in as admin","Egg curry lunch","PMFME · Check current intake","Delivery photos","Tiffin","Small product","Pickup code","Receiving code","Share photos with recipient"]){
    assert.match(translated(key,"hi"),/[ऀ-ॿ]/,key);
    assert.match(translated(key,"or"),/[଀-୿]/,key);
    assert.equal(translated(key,"en"),key);
  }
});
