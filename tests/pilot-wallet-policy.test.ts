import {test} from "node:test";
import assert from "node:assert/strict";
import {walletDisplayAmounts,allowPilotCredit,needsLiveWalletReview} from "../lib/pilot-wallet-policy";
test("Live keys disable starter credits even when a stale pilot flag remains enabled",()=>{
 assert.equal(allowPilotCredit("true","rzp_live_FAKE"),false);
 assert.equal(allowPilotCredit("true","rzp_test_FAKE"),true);
 assert.equal(allowPilotCredit("false","rzp_test_FAKE"),false);
 assert.equal(allowPilotCredit(undefined,undefined),false);
});
test("Live checkout holds test-funded accounts for review while clean accounts can proceed",()=>{
 assert.equal(needsLiveWalletReview(true,true,false),true);
 assert.equal(needsLiveWalletReview(true,false,true),true);
 assert.equal(needsLiveWalletReview(true,false,false),false);
 assert.equal(needsLiveWalletReview(false,true,true),false);
});

test("Android 2.1.6 review holds include existing reservations exactly once",()=>{
 const agent="Paustik-Android/2.1.6";
 assert.deepEqual(walletDisplayAmounts(agent,125.01,10.11,true),{balance:0,held:125.01});
 assert.deepEqual(walletDisplayAmounts(agent,125.01,10.11,false),{balance:114.90,held:10.11});
 for(const other of [null,"Mozilla/5.0","Paustik-Android/2.1.4","Paustik-Android/2.1.6-qa"]){
   assert.deepEqual(walletDisplayAmounts(other,125.01,10.11,true),{balance:114.90,held:10.11});
 }
});
