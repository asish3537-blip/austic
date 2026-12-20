import assert from "node:assert/strict";
import test from "node:test";
import type { prisma } from "../lib/prisma";
import { recordWeeklyReceipt, weeklyCheckoutAvailable } from "../lib/weekly-payment";

test("weekly receipt allocates a single capture once and rejects a mismatched amount", async t=>{
  const variables={
    PAUSTIK_WEEKLY_CHECKOUT_TEST_ENABLED:"1",
    RAZORPAY_KEY_ID:"rzp_test_fixture",
    RAZORPAY_KEY_SECRET:"fixture",
    RAZORPAY_WEBHOOK_SECRET:"fixture",
    VERCEL_ENV:"preview",
  };
  const old=Object.fromEntries(Object.keys(variables).map(name=>[name,process.env[name]]));
  Object.assign(process.env,variables);
  t.after(()=>{
    for(const [name,value] of Object.entries(old)){
      if(value===undefined)delete process.env[name];else process.env[name]=value;
    }
  });
  assert.equal(weeklyCheckoutAvailable(),true);

  const rows=[9600,10300].map((amount,i)=>({
    id:"p"+i,
    orderId:"o"+i,
    status:"PENDING",
    currency:"INR",
    amount:{mul:()=>({toFixed:()=>String(amount)})},
    order:{status:"CONFIRMED",paymentStatus:"PENDING",customerId:"customer",subscriptionId:"subscription",policySnapshot:null},
  }));
  const group={id:"weekly",subscriptionId:"subscription",amountPaise:19900,capturedAt:null as Date|null,providerPaymentId:null as string|null,payments:rows};
  const ledger: {orderId:string;reference:string}[]=[];
  let observedPaise=19899;
  t.mock.method(globalThis,"fetch",async()=>{
    return Response.json({id:"pay_fixture",order_id:"order_fixture",currency:"INR",amount:observedPaise,status:"captured",captured:true});
  });
  const trans={
    $queryRaw:async()=>[],
    weeklyPayment:{
      findUniqueOrThrow:async()=>group,
      update:async ({data}:{data:{capturedAt:Date;providerPaymentId:string}})=>Object.assign(group,data),
    },
    payment:{update:async()=>{}},
    order:{update:async()=>{}},
    orderEvent:{create:async()=>{}},
    paymentLedgerEntry:{create:async ({data}:{data:{orderId:string;reference:string}})=>ledger.push(data)},
  };
  const database={
    weeklyPayment:{findUnique:async()=>({...group,subscription:{customerId:"customer"}})},
    $transaction:async (fn:(tx:typeof trans)=>unknown)=>fn(trans),
  } as unknown as typeof prisma;
  await assert.rejects(recordWeeklyReceipt("order_fixture","pay_fixture",database),/amount does not match/);
  assert.equal(ledger.length,0);
  observedPaise=19900;
  assert.equal((await recordWeeklyReceipt("order_fixture","pay_fixture",database))?.paid,true);
  assert.equal((await recordWeeklyReceipt("order_fixture","pay_fixture",database))?.paid,true);
  assert.deepEqual(ledger.map(({orderId,reference})=>[orderId,reference]),[
    ["o0","razorpay-weekly:pay_fixture"],["o1","razorpay-weekly:pay_fixture"],
  ]);
  process.env.VERCEL_ENV="production";
  assert.equal(weeklyCheckoutAvailable(),false);
  assert.equal(await recordWeeklyReceipt("order_fixture","pay_fixture",database),null);
});
