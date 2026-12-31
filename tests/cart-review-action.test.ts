import test from "node:test";
import assert from "node:assert/strict";
import {cartReviewAction} from "../lib/cart-review-action";

for(const status of ["REQUESTED","ACCEPTED"]){
 test(status+" keeps mixed cart editable and quotable without a second submission",()=>{
  const rows=[{status:"DECLINED"},{status}];
  assert.deepEqual(cartReviewAction(false,3,rows,false),{visible:true,waiting:true,action:"quote"});
  assert.deepEqual(cartReviewAction(false,3,rows,true),{visible:true,waiting:true,action:null});
 });
}
test("a cleared or declined request permits submission only after review",()=>{
 for(const rows of [[],[{status:"DECLINED"}]]){
  assert.equal(cartReviewAction(false,3,rows,false).action,"quote");
  assert.equal(cartReviewAction(false,3,rows,true).action,"request");
 }
});
test("empty carts and kitchens have no customer review actions",()=>{
 for (const state of [cartReviewAction(true,3,[],true),cartReviewAction(false,0,[],false)])
  assert.deepEqual(state,{visible:false,waiting:false,action:null});
});
