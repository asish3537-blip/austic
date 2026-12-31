import test from "node:test";
import assert from "node:assert/strict";
import {weeklyPayoutCutoff,beneficiaryInput,maskedBeneficiary,summarizeEarnings,toPaise,payoutState,payoutReference} from "../lib/weekly-payout-policy";
import {weeklyEarningsWhere} from "../lib/partner-payout-eligibility";
import {registerBeneficiary,payoutPayload,submitProviderPayout,fetchProviderPayout,verifyProviderPayout,type Config} from "../lib/razorpayx-protocol";
import { cancellationRefundSplit } from "../lib/cancellation-refund-split";
const cfg:Config={id:"rzp_live_FAKE",secret:"not-a-real-secret",account:"12345678",limit:100000,scope:"test",enabled:true};
const id="11111111-1111-4111-8111-111111111111",row={id,paise:12450,fundAccountId:"fa_TEST123",kind:"BANK"};
test("weekly cutoff uses Monday midnight IST, including rollover",()=>{
 assert.equal(weeklyPayoutCutoff(new Date("2026-12-20T18:29:59Z")).toISOString(),"2026-12-13T18:30:00.000Z");
 assert.equal(weeklyPayoutCutoff(new Date("2026-12-20T18:30:00Z")).toISOString(),"2026-12-20T18:30:00.000Z");
 assert.equal(weeklyPayoutCutoff(new Date("2026-12-22T08:00:00Z")).toISOString(),"2026-12-20T18:30:00.000Z");
});
test("weekly query reserves only delivered, captured, unallocated, refund-free previous-week earnings",()=>{
 const q=weeklyEarningsWhere(id,"MOTHER",new Date("2026-12-20T18:30:00Z"));
 assert.equal(q.userId,id);assert.equal(q.beneficiaryRole,"MOTHER");assert.equal(q.payoutId,null);assert.equal(q.status,"AVAILABLE");
 const string=JSON.stringify(q);for(const fragment of ["DELIVERED","CAPTURED","REFUND","sourceRefund","razorpay:test:","weeklyPayment","mock","paustik.invalid"])assert.ok(string.includes(fragment));
 assert.equal(weeklyEarningsWhere(id,"DELIVERY_AGENT",undefined,id).payoutId,id);
});
test("net earnings deduct existing commission exactly once; malformed amounts fail closed",()=>{
 assert.deepEqual(summarizeEarnings([{grossAmount:"159.25",commissionAmount:"14.25",netAmount:"145.00"},{grossAmount:19,commissionAmount:0,netAmount:19}]),{gross:17825,commission:1425,net:16400});
 assert.throws(()=>summarizeEarnings([{grossAmount:"100",commissionAmount:"5",netAmount:"90"}]));
 for(const n of ["1.001","-1","NaN","Infinity","1e10"])assert.throws(()=>toPaise(n));
});
test("bank and UPI input is validated and displayed only masked",()=>{
 const input=beneficiaryInput.parse({kind:"BANK",name:"Example User",accountNumber:"00123456789",ifsc:"sbin0001234"});
 assert.equal(maskedBeneficiary(input),"Bank •••• 6789 · SBIN0001234");
 assert.equal(maskedBeneficiary(beneficiaryInput.parse({kind:"UPI",vpa:"sample@bank"})),"UPI sa•••@bank");
 assert.equal(beneficiaryInput.safeParse({kind:"BANK",name:"Test",accountNumber:"123",ifsc:"SBIN0001234"}).success,false);
 assert.equal(beneficiaryInput.safeParse({kind:"UPI",vpa:"x",userId:id}).success,false);
});
test("destination registration returns masked provider token only, using mocked HTTP",async()=>{
 const calls:{url:string;body:Record<string,unknown>}[]=[];
 const sender=async(url:RequestInfo|URL,init?:RequestInit)=>{calls.push({url:String(url),body:JSON.parse(String(init?.body))});return Response.json(calls.length===1?{id:"cont_X"}:{id:"fa_TEST123",contact_id:"cont_X",account_type:"bank_account",active:true});};
 const result=await registerBeneficiary(cfg,{id,name:"Example"},beneficiaryInput.parse({kind:"BANK",name:"Example User",accountNumber:"00123456789",ifsc:"SBIN0001234"}),sender as typeof fetch);
 assert.equal(result.providerFundAccountId,"fa_TEST123");assert.equal(calls.length,2);assert.ok(!JSON.stringify(result).includes("00123456789"));assert.ok(calls[1].url.endsWith("/fund_accounts"));
});
test("payout payload requires live enablement, limit, INR, correct method and stable key",async()=>{
 assert.equal(payoutPayload(cfg,row).amount,12450);assert.equal(payoutPayload(cfg,row).mode,"IMPS");assert.equal(payoutPayload(cfg,{...row,kind:"UPI"}).mode,"UPI");
 assert.throws(()=>payoutPayload({...cfg,enabled:false},row));assert.throws(()=>payoutPayload({...cfg,limit:100},row));
 let requests=0;
 const sender=async(url:RequestInfo|URL,init?:RequestInit)=>{requests++;assert.equal(String(url),"https://api.razorpay.com/v1/payouts");assert.equal(new Headers(init?.headers).get("X-Payout-Idempotency"),id);const body=JSON.parse(String(init?.body));assert.equal(body.currency,"INR");assert.equal(body.reference_id,payoutReference(id));assert.equal(body.queue_if_low_balance,false);return Response.json({id:"pout_X",status:"processing"});};
 await submitProviderPayout(cfg,row,sender as typeof fetch);assert.equal(requests,1);
});
test("provider verification fails for wrong amount, currency, reference, destination or known ID",()=>{
 const remote={id:"pout_X",amount:row.paise,currency:"INR",fund_account_id:row.fundAccountId,reference_id:payoutReference(id),status:"processed",utr:"ABC123"};
 const args={...row,providerPayoutId:null};assert.equal(verifyProviderPayout(remote,args).utr,"ABC123");
 for(const patch of [{amount:1},{currency:"USD"},{reference_id:"another"},{fund_account_id:"fa_Z"},{id:"other"},{status:null}])assert.throws(()=>verifyProviderPayout({...remote,...patch},args));
 assert.throws(()=>verifyProviderPayout(remote,{...args,providerPayoutId:"pout_Y"}));
});
test("only provider processed is paid; unknown, queued and pending stay processing; failure/reversal is terminal",()=>{
 for(const status of ["queued","pending","processing","unknown"])assert.equal(payoutState(status),"PROCESSING");
 assert.equal(payoutState("processed"),"PAID");
 for(const status of ["failed","reversed","cancelled","rejected"])assert.equal(payoutState(status),"FAILED");
});
test("provider status fetch is GET only and can never send money",async()=>{
 await fetchProviderPayout(cfg,"pout_TEST",async(url,init)=>{assert.equal(String(url),"https://api.razorpay.com/v1/payouts/pout_TEST");assert.equal(init?.method,"GET");assert.equal(init?.body,undefined);return Response.json({status:"processed"});});
});
test("original-source refunds keep wallet credit and external refund split distinct",()=>{
 assert.deepEqual(cancellationRefundSplit(5000,7000,0,"source"),{walletPaise:5000,gatewayPaise:7000,totalPaise:12000,feePaise:0});
 assert.deepEqual(cancellationRefundSplit(9000,0,0,"source"),{walletPaise:9000,gatewayPaise:0,totalPaise:9000,feePaise:0});
});
test("manual defaults to source unless payer opts in, automatic refunds keep source policy",async()=>{
 const {readFile}=await import("node:fs/promises");
 const [manual,overdue,late]=await Promise.all([
  readFile("app/api/customer/orders/[orderId]/cancel/route.ts","utf8"),
  readFile("lib/overdue-orders.ts","utf8"),
  readFile("lib/razorpay.ts","utf8")]);
 assert.match(manual,/const preference=optedIn\?"wallet":"source"/);
 assert.match(manual,/!creditEnabled\|\|requestedPreference!=="wallet"/);
 assert.match(manual,/!preview&&!expected/);
 assert.match(overdue,/queueFullSourceRefund\(tx,payment\)/);
 assert.doesNotMatch(overdue,/walletSpent \+ captured/);
 assert.match(late,/const sourceRefundQueued = closed;/);
});
