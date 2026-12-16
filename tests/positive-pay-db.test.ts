import test from "node:test";
import assert from "node:assert/strict";
import { createHmac,randomUUID } from "node:crypto";
import { positivePayTestMode } from "../lib/positive-pay-mode";
// Opt-in, disposable localhost database only. No provider network calls.
test("Positive Pay DB integration: verified credit, refund reserve, duplicate and simultaneous payout requests", {skip:!positivePayTestMode()}, async t=>{
  const {prisma}=await import("../lib/prisma");
  const {seedPilotLifecycle}=await import("../lib/pilot-lifecycle");
  const {createTopUp,captureTopUp,positivePayOverview,refundUnusedTopUp}=await import("../lib/positive-pay-topup");
  const {getPartnerWithdrawal,reserveTestWithdrawal,resolveTestWithdrawal}=await import("../lib/positive-pay-withdrawal");
  const {walletBalance,lockWallet}=await import("../lib/marketplace-rules");
  const {awardTestPoints}=await import("../lib/positive-pay-points");
  const {POST:webhook}=await import("../app/api/payments/razorpay/positive-pay-webhook/route");
  const oldFetch=globalThis.fetch;
  t.after(async()=>{globalThis.fetch=oldFetch;await prisma.$disconnect();});
  // Only mocked provider fixtures; no actual Razorpay Test API calls.
  process.env.RAZORPAY_PILOT_KEY_ID="rzp_test_MockedFixture";
  process.env.RAZORPAY_PILOT_KEY_SECRET="mocked-not-a-provider-secret";
  process.env.RAZORPAY_PILOT_WEBHOOK_SECRET="mocked-not-a-provider-secret";
  const orders=await seedPilotLifecycle();
  const user=await prisma.user.findUniqueOrThrow({where:{email:"pilot.lifecycle.customer@paustik.invalid"}});
  const customer=user.id;
  let providerOrderId="order_Positive"+randomUUID().replaceAll("-","");
  let paymentId="pay_Positive"+randomUUID().replaceAll("-","");
  let refundId="rfnd_Positive"+randomUUID().replaceAll("-","");
  let refund:Record<string,unknown>|null=null,refundPosts=0,remoteOrderId="",captured=true;
  globalThis.fetch=async(input,options)=>{
    const url=String(input);
    assert.ok(url.startsWith("https://api.razorpay.com/v1/"),"no unexpected network");
    if(url.endsWith("/orders")){
      remoteOrderId=JSON.parse(String(options?.body)).receipt;
      return Response.json({id:providerOrderId,amount:10000,currency:"INR"});
    }
    if(url.includes("/refunds?"))return Response.json({items:refund?[refund]:[]});
    if(url.endsWith("/refund")){
      refundPosts++;refund={id:refundId,payment_id:paymentId,amount:10000,currency:"INR",status:"pending",receipt:remoteOrderId};
      return Response.json(refund);
    }
    if(url.endsWith("/payments/"+paymentId))return Response.json({id:paymentId,order_id:providerOrderId,amount:10000,currency:"INR",status:captured?"captured":"authorized",captured,amount_refunded:0});
    throw Error("Unexpected mock URL "+url);
  };
  const opening=(await positivePayOverview(customer)).availablePaise,legacyOpening=await walletBalance(prisma,customer);
  const request=randomUUID();
  const intent=await createTopUp(customer,request,10000);
  assert.equal(intent.paid,false);
  assert.equal((await createTopUp(customer,request,10000)).id,intent.id);
  await assert.rejects(createTopUp(customer,request,10001),/REQUEST_CONFLICT/);
  captured=false;
  assert.equal((await captureTopUp(providerOrderId,paymentId)).paid,false);
  assert.equal((await positivePayOverview(customer)).availablePaise,opening);
  captured=true;
  await Promise.all([captureTopUp(providerOrderId,paymentId),captureTopUp(providerOrderId,paymentId)]);
  assert.equal((await positivePayOverview(customer)).availablePaise,opening+10000);
  assert.equal(await walletBalance(prisma,customer),legacyOpening);
  assert.equal(await prisma.walletLedgerEntry.count({where:{reference:"positive-pay:test:topup:"+intent.id}}),1);
  const raw=JSON.stringify({event:"payment.captured",payload:{payment:{entity:{id:paymentId,order_id:providerOrderId}}}});
  const hook=(signature:string)=>webhook(new Request("http://localhost/api/payments/razorpay/positive-pay-webhook",{method:"POST",body:raw,headers:{"x-razorpay-signature":signature}}));
  assert.equal((await hook("00".repeat(32))).status,401);
  const signature=createHmac("sha256",process.env.RAZORPAY_PILOT_WEBHOOK_SECRET!).update(raw).digest("hex");
  assert.equal((await hook(signature)).status,200);
  assert.equal((await positivePayOverview(customer)).availablePaise,opening+10000);
  assert.equal((await refundUnusedTopUp(customer,intent.id)).refundStatus,"PENDING");
  assert.equal((await positivePayOverview(customer)).availablePaise,opening);
  await refundUnusedTopUp(customer,intent.id);
  assert.equal(refundPosts,1);
  assert.ok(refund);
  Object.assign(refund!,{status:"processed"});
  assert.equal((await refundUnusedTopUp(customer,intent.id)).refundStatus,"REFUNDED");
  await refundUnusedTopUp(customer,intent.id);
  assert.equal((await positivePayOverview(customer)).availablePaise,opening);
  assert.equal(refundPosts,1);
  console.log(JSON.stringify({case:"customer mock ₹100 captured twice, refund pending then processed",opening,afterCapture:opening+10000,afterRefund:opening,legacyOpening,legacyClosing:await walletBalance(prisma,customer),refundPosts}));
  // A verified failed refund releases its reserved credit once; stale retries do not
  // create a second provider refund or a second credit.
  providerOrderId="order_Positive"+randomUUID().replaceAll("-","");
  paymentId="pay_Positive"+randomUUID().replaceAll("-","");
  refundId="rfnd_Positive"+randomUUID().replaceAll("-","");
  refund=null;refundPosts=0;
  const failedIntent=await createTopUp(customer,randomUUID(),10000);
  await captureTopUp(providerOrderId,paymentId);
  await refundUnusedTopUp(customer,failedIntent.id);
  assert.equal((await positivePayOverview(customer)).availablePaise,opening);
  assert.ok(refund);Object.assign(refund!,{status:"failed"});
  await Promise.all([refundUnusedTopUp(customer,failedIntent.id),refundUnusedTopUp(customer,failedIntent.id)]);
  assert.equal((await positivePayOverview(customer)).availablePaise,opening+10000);
  assert.equal(refundPosts,1);
  console.log(JSON.stringify({case:"failed unused test funding refund",opening:opening+10000,reserved:opening,closing:opening+10000,refundPosts}));
  await prisma.positivePayPolicy.upsert({where:{id:"test"},update:{motherMinimumPaise:10000,riderMinimumPaise:10000,pointsPerRupee:2},create:{id:"test",motherMinimumPaise:10000,riderMinimumPaise:10000,pointsPerRupee:2}});
  const sample=await prisma.order.findUniqueOrThrow({where:{id:orders[0].id}});
  // Synthetic paid-and-delivered order fixture, not a real delivery or gateway transaction.
  const rewardOrder=await prisma.order.create({data:{orderNumber:"PS-PP-FIXTURE-"+randomUUID(),customerId:sample.customerId,motherId:sample.motherId,kitchenId:sample.kitchenId,addressId:sample.addressId,status:"DELIVERED",paymentStatus:"CAPTURED",subtotal:100,deliveryFee:30,totalAmount:130,scheduledFor:new Date(),payments:{create:{provider:"razorpay",providerPaymentId:"pay_Fixture"+randomUUID().replaceAll("-",""),idempotencyKey:"razorpay:test:order_Fixture"+randomUUID().replaceAll("-",""),amount:130,status:"CAPTURED",capturedAt:new Date()}}}});
  const priorPoints=(await positivePayOverview(customer)).points;
  const award=()=>prisma.$transaction(async tx=>{await lockWallet(tx,customer);await awardTestPoints(tx,rewardOrder.id);});
  await Promise.all([award(),award()]);
  assert.equal(await prisma.positivePayPointAward.count({where:{orderId:rewardOrder.id}}),1);
  assert.equal((await positivePayOverview(customer)).points,priorPoints+200);
  console.log(JSON.stringify({case:"eligible completed Test paid order (fixture)",openingPoints:priorPoints,closingPoints:priorPoints+200,awards:1}));
  for(const [tag,role,kind] of [["mother","MOTHER","BANK"],["courier","DELIVERY_AGENT","UPI"]] as const){
    const partner=await prisma.user.findUniqueOrThrow({where:{email:"pilot.lifecycle."+tag+"@paustik.invalid"}});
    // Fixture earnings for an already-delivered synthetic order only.
    await prisma.earning.upsert({where:{orderId_userId_beneficiaryRole:{orderId:orders[0].id,userId:partner.id,beneficiaryRole:role}},update:{grossAmount:250,netAmount:250,status:"AVAILABLE"},create:{orderId:orders[0].id,userId:partner.id,beneficiaryRole:role,grossAmount:250,netAmount:250,status:"AVAILABLE",availableAt:new Date()}});
    const start=await getPartnerWithdrawal(partner.id,role);
    assert.ok("availablePaise" in start);assert.equal(start.availablePaise,25000);
    const reserve=(amount:number,id=randomUUID())=>reserveTestWithdrawal(partner.id,role,id,amount,kind);
    await assert.rejects(reserve(9999),/BELOW_MINIMUM/);
    await assert.rejects(reserve(25001),/INSUFFICIENT_BALANCE/);
    const id=randomUUID();
    const results=await Promise.all([reserve(10000,id),reserve(10000,id)]);
    assert.equal(results[0].id,results[1].id);assert.equal(results[1].availablePaise,15000);
    await assert.rejects(reserve(11000,id),/REQUEST_CONFLICT/);
    await Promise.all([resolveTestWithdrawal(results[0].id,"FAILED"),resolveTestWithdrawal(results[0].id,"FAILED")]);
    const afterFail=await getPartnerWithdrawal(partner.id,role);assert.ok("availablePaise" in afterFail);assert.equal(afterFail.availablePaise,25000);
    const concurrent=await Promise.allSettled([reserve(15000),reserve(15000)]);
    const fulfilled=concurrent.filter(x=>x.status==="fulfilled");assert.equal(fulfilled.length,1);
    const chosen=fulfilled[0];if(chosen.status!=="fulfilled")throw Error();
    assert.equal(chosen.value.availablePaise,10000);
    await resolveTestWithdrawal(chosen.value.id,"PAID");
    await Promise.all([resolveTestWithdrawal(chosen.value.id,"REVERSED"),resolveTestWithdrawal(chosen.value.id,"REVERSED")]);
    await resolveTestWithdrawal(chosen.value.id,"PAID"); // stale event
    const final=await getPartnerWithdrawal(partner.id,role);assert.ok("availablePaise" in final);assert.equal(final.availablePaise,25000);
    console.log(JSON.stringify({case:role+" "+kind,opening:25000,belowMinimum:25000,overBalance:25000,exactMinimumAndDuplicate:15000,failedTwice:25000,concurrentReservations:10000,paid:10000,reversedTwiceAndStaleEvent:final.availablePaise}));
  }
});
