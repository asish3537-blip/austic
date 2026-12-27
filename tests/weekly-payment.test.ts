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

  const rows=[9600,10300,11100].map((amount,i)=>({
    id:"p"+i,
    orderId:"o"+i,
    status:"PENDING",
    currency:"INR",
    amount:{mul:()=>({toFixed:()=>String(amount)})},
    order:{orderedAt:new Date(),weeklyPaymentDueAt:new Date(Date.now()+3600000),scheduledFor:new Date(Date.now()+i*86400000),status:"CONFIRMED",paymentStatus:"PENDING",customerId:"customer",subscriptionId:"subscription",policySnapshot:null,orderNumber:"PS-"+i,mother:{userId:"mother"}},
  }));
  const group={id:"weekly",subscriptionId:"subscription",amountPaise:31000,capturedAt:null as Date|null,providerPaymentId:null as string|null,payments:rows};
  const notices: {userId:string;entityId:string;title:string}[]=[];
  const ledger: {orderId:string;reference:string}[]=[];
  let observedPaise=30999;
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
    notification:{updateMany:async()=>({count:0}),create:async({data}:{data:typeof notices[number]})=>notices.push(data)},
    paymentLedgerEntry:{create:async ({data}:{data:{orderId:string;reference:string}})=>ledger.push(data)},
  };
  const database={
    weeklyPayment:{findUnique:async()=>({...group,subscription:{customerId:"customer"}})},
    $transaction:async (fn:(tx:typeof trans)=>unknown)=>fn(trans),
  } as unknown as typeof prisma;
  await assert.rejects(recordWeeklyReceipt("order_fixture","pay_fixture",database),/amount does not match/);
  assert.equal(ledger.length,0);
  observedPaise=31000;
  assert.equal((await recordWeeklyReceipt("order_fixture","pay_fixture",database))?.paid,true);
  assert.equal((await recordWeeklyReceipt("order_fixture","pay_fixture",database))?.paid,true);
  assert.deepEqual(ledger.map(({orderId,reference})=>[orderId,reference]),[
    ["o0","razorpay-weekly:pay_fixture"],["o1","razorpay-weekly:pay_fixture"],["o2","razorpay-weekly:pay_fixture"],
  ]);
  assert.deepEqual(notices.filter(n=>n.userId==="customer").map(n=>[n.userId,n.entityId,n.title]),[["customer","subscription","Your meal plan is subscribed"]]);
  assert.deepEqual(notices.filter(row=>row.userId==="mother").map(row=>row.entityId),["o0"]);
  process.env.VERCEL_ENV="production";
  assert.equal(weeklyCheckoutAvailable(),false);
  assert.equal(await recordWeeklyReceipt("order_fixture","pay_fixture",database),null);
  const liveSettlements:{affectedOrderIds:string[];fulfilmentOrderIds:string[]}[]=[];
  process.env.RAZORPAY_KEY_ID="rzp_live_fixture";
  group.capturedAt=null;
  group.providerPaymentId=null;
  ledger.length=0;
  notices.length=0;
  assert.equal((await recordWeeklyReceipt("order_fixture","pay_fixture",database,value=>liveSettlements.push(value)))?.paid,true);
  assert.deepEqual(liveSettlements[0]?.affectedOrderIds,["o0","o1","o2"]);
  assert.deepEqual(liveSettlements[0]?.fulfilmentOrderIds,["o0","o1","o2"]);
  assert.equal(ledger.length,3);
  await recordWeeklyReceipt("order_fixture","pay_fixture",database,value=>liveSettlements.push(value));
  assert.deepEqual(notices.filter(n=>n.userId==="customer").map(n=>[n.userId,n.entityId,n.title]),[["customer","subscription","Your meal plan is subscribed"],["customer","weekly","Payment receipt"]]);
});

test("three-day checkout is reused; cancelling one unpaid day creates a replacement for only two meals", async t=>{
  const {createWeeklyCheckout}=await import("../lib/weekly-payment");
  const {Prisma}=await import("../app/generated/prisma/client");
  const variables={
    PAUSTIK_WEEKLY_CHECKOUT_TEST_ENABLED:"1",RAZORPAY_KEY_ID:"rzp_test_fixture",
    RAZORPAY_KEY_SECRET:"fixture",RAZORPAY_WEBHOOK_SECRET:"fixture",VERCEL_ENV:"preview",
  };
  const old=Object.fromEntries(Object.keys(variables).map(name=>[name,process.env[name]]));
  Object.assign(process.env,variables);
  t.after(()=>{for(const [name,value] of Object.entries(old)){if(value===undefined)delete process.env[name];else process.env[name]=value;}});
  type Row = {id:string;orderId:string;status:string;currency:string;amount:InstanceType<typeof Prisma.Decimal>;weeklyPaymentId:string|null;providerPaymentId:null;idempotencyKey:null};
  const orders=[96,103,111].map((amount,i)=>{
    const id="o"+i;
    const p:Row={id:"p"+i,orderId:id,status:"PENDING",currency:"INR",amount:new Prisma.Decimal(amount),weeklyPaymentId:null,providerPaymentId:null,idempotencyKey:null};
    return {id,status:"ORDER_PLACED",paymentStatus:"PENDING",scheduledFor:new Date(Date.now()+86400000*(i+1)),weeklyPaymentDueAt:new Date(Date.now()+3600000),orderNumber:"TEST-LIFE-"+i,policySnapshot:null,currency:"INR",totalAmount:p.amount,payments:[p]};
  });
  type Group = {id:string;amountPaise:number;providerOrderRef:string;manualCapture:boolean;createdAt:Date;supersededAt:Date|null;capturedAt:null;capturePaymentId:null};
  const groups:Group[]=[];
  const gatewayAmounts:number[]=[];
  t.mock.method(globalThis,"fetch", async (_url:string,init:RequestInit)=>{
    const body=JSON.parse(String(init.body));
    gatewayAmounts.push(body.amount);
    return Response.json({id:"order_fixture"+gatewayAmounts.length,amount:body.amount,currency:"INR"});
  });
  const tx={
    $queryRaw:async()=>[],
    subscription:{findFirst:async()=>({orders,weeklyPayments:groups.filter(group=>!group.supersededAt).map(group=>({...group,payments:orders.flatMap(order=>order.payments.filter(row=>row.weeklyPaymentId===group.id).map(row=>({...row,order})))}))})},
    weeklyPayment:{
      create:async({data}:{data:Group})=>groups.push({...data,createdAt:new Date(),supersededAt:null,capturedAt:null,capturePaymentId:null}),
      update:async({where,data}:{where:{id:string};data:Partial<Group>})=>Object.assign(groups.find(group=>group.id===where.id)!,data),
    },
    payment:{
      updateMany:async({where,data}:{where:Partial<Row>;data:Partial<Row>})=>{
        const matched=orders.flatMap(o=>o.payments).filter(row=>Object.entries(where).every(([key,value])=>row[key as keyof Row]===value));
        matched.forEach(row=>Object.assign(row,data));return {count:matched.length};
      },
      create:async({data}:{data:Row})=>orders.find(o=>o.id===data.orderId)!.payments.push({...data,id:"new-"+data.orderId,status:"PENDING",providerPaymentId:null,idempotencyKey:null}),
    },
  };
  const database={$transaction:async(fn:(arg:typeof tx)=>unknown)=>fn(tx)} as unknown as typeof prisma;
  const first=await createWeeklyCheckout("sub","customer",database);
  assert.equal(first.amount,31000);
  assert.equal((await createWeeklyCheckout("sub","customer",database)).providerOrderId,first.providerOrderId);
  assert.deepEqual(gatewayAmounts,[31000]);
  orders[0]!.status="CANCELLED";
  const replacement=await createWeeklyCheckout("sub","customer",database);
  assert.equal(replacement.amount,21400);
  assert.notEqual(replacement.providerOrderId,first.providerOrderId);
  assert.deepEqual(gatewayAmounts,[31000,21400]);
  assert.ok(groups[0]?.supersededAt);
  assert.equal(orders[0]!.payments.filter(row=>row.status==="PENDING").length,0);
  assert.equal(orders[1]!.payments.filter(row=>row.status==="PENDING").length,1);
  assert.equal(orders[2]!.payments.filter(row=>row.status==="PENDING").length,1);
});
