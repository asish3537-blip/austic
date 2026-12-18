import {test} from "node:test";
import assert from "node:assert/strict";
import {matchesDeposit,creditDeposit,depositConfig} from "../lib/test-deposit";
import {allowPilotCredit} from "../lib/pilot-wallet-policy";

test("top-up requires the approved test environment and captured INR amount",()=>{
 assert.equal(allowPilotCredit("true",undefined),false);
 assert.equal(allowPilotCredit("true","rzp_live_example"),false);
 const previous=process.env.VERCEL_ENV;
 try{process.env.VERCEL_ENV="production";assert.equal(depositConfig(),null)}
 finally{if(previous===undefined)delete process.env.VERCEL_ENV;else process.env.VERCEL_ENV=previous}
 const d={userId:"test",amount:100,providerOrderId:"order_test"};
 const valid={id:"pay_one",order_id:"order_test",amount:100,currency:"INR",status:"captured",captured:true,amount_refunded:0,refund_status:null};
 assert.equal(matchesDeposit(d,"pay_one",valid),true);
 for(const wrong of [{id:"pay_two"},{order_id:"order_wrong"},{amount:200},{currency:"USD"},{captured:false},{status:"failed"},{amount_refunded:1},{refund_status:"full"}]){
  assert.equal(matchesDeposit(d,"pay_one",{...valid,...wrong}),false);
 }
});
test("confirmed test deposit and webhook retry result in one ₹1 entry",async()=>{
 const intent={userId:"test",amount:100,providerOrderId:"order_test"};
 const entries:{amount:number}[]=[];
 const tx={$queryRaw:async()=>[],walletLedgerEntry:{findUnique:async()=>entries[0],aggregate:async()=>({_sum:{amount:0}}),create:async({data}:{data:{amount:number}})=>entries.push(data)}} as never;
 await creditDeposit(tx,intent,"pay_one");await creditDeposit(tx,intent,"pay_one");
 assert.equal(entries.length,1);assert.equal(entries[0].amount,1);
 await assert.rejects(creditDeposit(tx,intent,"pay_two"),/CONFLICT/);
});
