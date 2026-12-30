import assert from "node:assert/strict";
import {createHmac,randomUUID} from "node:crypto";
import {readFileSync,writeFileSync} from "node:fs";
import {prisma} from "../lib/prisma";
import {kitchenTips,createKitchenTipService,type TipGateway} from "../lib/kitchen-tips";
import {splitKitchenTip,tipEnvironment} from "../lib/kitchen-tip-policy";
import {razorpayConfig,razorpayRequest} from "../lib/razorpay";
import {POST as merchantWebhook} from "../app/api/payments/razorpay/webhook/route";
const plan=JSON.parse(readFileSync("scripts/qa-kitchen-tip-plan.json","utf8")) as {run:string;phase:"checkout"|"reconcile";amountPaise:number;providerOrderId?:string;tipId?:string};
const db=new URL(process.env.DATABASE_URL!);
assert.equal(db.hostname,"127.0.0.1");assert.equal(db.pathname,"/kitchen_tips_test");
assert.equal(process.env.NODE_ENV,"test");assert.equal(process.env.PAUSTIK_LOCAL_POSTGRES,"true");
const provider=razorpayConfig(),mode=tipEnvironment(process.env,provider);
assert.ok(provider&&mode?.mode==="test");assert.match(provider.id,/^rzp_test_/);
assert.equal(plan.amountPaise,2000);assert.match(plan.run,/^paustik-tip174-[A-Za-z0-9-]+$/);
const gateway:TipGateway={config:()=>({...provider,...mode,enabled:true}),request:(path,body,refundKey)=>razorpayRequest(path,path==="orders"&&body?{...(body as object),notes:{paustik_flow:"mother_kitchen_tip",qa_run:plan.run}}:body,refundKey)};
const svc=createKitchenTipService(gateway);
type Row=Record<string,any>;
const id=()=>randomUUID();
async function user(role:"CUSTOMER"|"MOTHER"|"ADMIN"){return prisma.user.create({data:{name:"Synthetic "+role,email:id()+"@paustik.invalid",role,status:"ACTIVE",passwordHash:"local-fixture-only"}});}
async function fixture(){const customer=await user("CUSTOMER"),mother=await user("MOTHER"),admin=await user("ADMIN");
 const m=await prisma.motherProfile.create({data:{userId:mother.id,cuisine:"Fixture",verificationStatus:"APPROVED"}});
 const k=await prisma.kitchen.create({data:{motherId:m.id,name:"Synthetic kitchen",addressLine1:"Fixture",locality:"Fixture",city:"Fixture",pinCode:"000000",cuisine:"Fixture",verificationStatus:"APPROVED"}});
 const address=await prisma.address.create({data:{userId:customer.id,recipientName:"Fixture",phone:"0000000000",addressLine1:"Fixture",locality:"Fixture",city:"Fixture",pinCode:"000000"}});
 const order=await prisma.order.create({data:{orderNumber:"TEST-TIP-"+id(),customerId:customer.id,motherId:m.id,kitchenId:k.id,addressId:address.id,status:"DELIVERED",paymentStatus:"CAPTURED",scheduledFor:new Date(),subtotal:100,totalAmount:130,currency:"INR"}});
 return {customer,mother,admin,order};
}
function save(orderId:string,tipId:string){writeFileSync("lib/qa-kitchen-tip-fixture.json",JSON.stringify({providerOrderId:orderId,tipId,amountPaise:plan.amountPaise,run:plan.run}));}
async function signed(event:string,payload:Row,valid=true){const raw=JSON.stringify({event,payload});const signature=valid?createHmac("sha256",process.env.RAZORPAY_WEBHOOK_SECRET!).update(raw).digest("hex"):"0".repeat(64);return merchantWebhook(new Request("http://localhost/api/payments/razorpay/webhook",{method:"POST",headers:{"x-razorpay-signature":signature,"content-type":"application/json"},body:raw}));}
try{
 const {customer,mother,admin,order}=await fixture();
 if(plan.phase==="checkout"){
  const recent=await razorpayRequest("orders?count=100") as {items:Row[]};
  const existing=recent.items.filter(x=>x.notes?.qa_run===plan.run);
  assert.ok(existing.length<=1,"Multiple test intents; manual review required");
  let providerOrderId:string,tipId:string;
  if(existing.length){const r=existing[0];assert.match(r.id,/^order_[A-Za-z0-9]+$/);assert.equal(r.amount,plan.amountPaise);assert.equal(r.currency,"INR");assert.match(r.receipt,/^tip-[0-9a-f-]{36}$/);providerOrderId=r.id;tipId=r.receipt.slice(4);}
  else{const r=await svc.checkout(customer,order.id,plan.amountPaise);assert.ok(r.checkout);providerOrderId=r.checkout.providerOrderId;tipId=r.tip.id;assert.equal(r.tip.kitchenPaise,1800);assert.equal(r.tip.platformPaise,200);}
  const remote=await razorpayRequest("orders/"+providerOrderId) as Row;assert.equal(remote.amount,2000);assert.equal(remote.currency,"INR");assert.equal(remote.receipt,"tip-"+tipId);assert.equal(remote.notes.qa_run,plan.run);
  save(providerOrderId,tipId);console.log("QA_TIP_PROVIDER_CREATE_PASS amount=2000 kitchen=1800 platform=200 order="+providerOrderId+" tip="+tipId);
 }else{
  assert.match(plan.providerOrderId??"",/^order_[A-Za-z0-9]+$/);assert.match(plan.tipId??"",/^[0-9a-f-]{36}$/);
  const providerOrderId=plan.providerOrderId!,tipId=plan.tipId!;
  const remote=await razorpayRequest("orders/"+providerOrderId) as Row;
  assert.equal(remote.receipt,"tip-"+tipId);assert.equal(remote.notes.qa_run,plan.run);assert.equal(remote.amount,2000);assert.equal(remote.currency,"INR");
  const payments=await razorpayRequest("orders/"+providerOrderId+"/payments") as {items:Row[]};const list=payments.items.filter(p=>p.captured===true&&["captured","refunded"].includes(p.status));
  assert.equal(list.length,1,"Exactly one authenticated Test Mode capture required");
  const p=list[0];assert.equal(p.amount,2000);assert.equal(p.currency,"INR");assert.equal(p.order_id,providerOrderId);
  await prisma.kitchenTip.create({data:{id:tipId,orderId:order.id,beneficiaryId:mother.id,...splitKitchenTip(2000),providerMode:"test",providerOrderId}});
  assert.equal((await signed("payment.captured",{payment:{entity:p}},false)).status,401);
  assert.equal((await signed("payment.captured",{payment:{entity:p}})).status,200);
  assert.equal((await signed("payment.captured",{payment:{entity:p}})).status,200);
  const captured=await prisma.kitchenTip.findUniqueOrThrow({where:{id:tipId}});
  assert.equal(captured.providerPaymentId,p.id);assert.equal(captured.kitchenPaise,1800);assert.equal(captured.platformPaise,200);
  console.log("QA_TIP_ACTUAL_CAPTURE_PASS amount=2000 signed_webhook_handler_replay=2");
  if(captured.paymentStatus==="CAPTURED"&&p.amount_refunded===0){
   const payout=await svc.requestPayout(mother,tipId,"synthetic@fixture");assert.equal(payout.payoutStatus,"REQUESTED");const dest=await svc.adminInspect(admin,tipId);assert.equal(dest.vpa,"synthetic@fixture");
   const ref=String(parseInt(id().replaceAll("-","").slice(0,12),16)%1000000000).padStart(9,"0");
   const claim=await svc.claimPayout(admin,tipId,{beneficiaryName:"Synthetic kitchen",settlementReference:ref+"001",amountPaise:1800,verifiedFundsPaise:1800});assert.ok(claim.claimed);assert.equal((await svc.adminInspect(admin,tipId)).qr,null);
   const bank=await svc.bankReceipt(admin,tipId,"NO_DEBIT",ref+"002",1800);assert.equal(bank.payoutStatus,"NO_DEBIT");assert.equal((await svc.getReceipt(mother,tipId)).receipts.length,1);assert.equal((await svc.getReceipt(customer,tipId)).receipts.length,0);
   console.log("QA_TIP_RECEIPT_PASS verified_split=1800+200 synthetic_no_debit=true no_transfer=true");
   await svc.requestRefund(customer,order.id,"Test Mode refund");const refund=await svc.adminAction(admin,tipId,"approve_refund");assert.ok(["REFUND_PENDING","REFUNDED"].includes(refund.paymentStatus));
  }
  let result:Row|undefined;
  for(let i=0;i<16;i++){const refunds=await razorpayRequest("payments/"+p.id+"/refunds?count=100") as {items:Row[]};result=refunds.items.find(r=>r.receipt==="tip-"+tipId);if(result?.status==="processed")break;if(result?.status==="failed")throw Error("Actual Test Mode refund failed");await new Promise(r=>setTimeout(r,3000));}
  assert.ok(result,"Missing actual refund");assert.equal(result.status,"processed");assert.equal(result.amount,2000);assert.equal(result.payment_id,p.id);
  assert.equal((await signed("refund.processed",{refund:{entity:result}})).status,200);assert.equal((await signed("refund.processed",{refund:{entity:result}})).status,200);
  const receipt=await kitchenTips.getReceipt(customer,tipId);assert.equal(receipt.paymentStatus,"REFUNDED");assert.equal(receipt.refundedPaise,2000);assert.equal(receipt.providerRefundId,result.id);assert.deepEqual(await prisma.order.findUnique({where:{id:order.id}}),order);
  save(providerOrderId,tipId);console.log("QA_TIP_ACTUAL_REFUND_PASS amount=2000 provider=processed signed_webhook_handler_replay=2 original_order_unchanged=true");
 }
}finally{await prisma.$disconnect();}
