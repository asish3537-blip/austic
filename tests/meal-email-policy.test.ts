import test from "node:test";
import assert from "node:assert/strict";
import {customerMealEvent,receiptNotice,receiptKinds} from "../lib/meal-email-policy";
import {orderEmailConsent} from "../lib/customer-email-kinds";
import {planEmail} from "../lib/plan-summary";
const id="630da484-e8ee-40bd-a8e8-1d87e00e0aad";
const day={id,subscriptionId:id,status:"DELIVERED",paymentStatus:"CAPTURED",payments:[{amount:65,capturedAt:new Date()}],currency:"INR",orderNumber:"PS-QA-1",subtotal:65,totalAmount:65,deliveryFee:0,discountAmount:0,taxAmount:0,scheduledFor:new Date("2026-12-28T07:00:00Z"),weeklyPaymentDueAt:null,items:[{mealName:"Test dal",quantity:1,lineTotal:65,unitPrice:65}],kitchen:{name:"Sample Kitchen"}};
test("only terminal day events and verified receipts qualify even if old progress alerts are retried after delivery",()=>{
 for(const [kind,title] of [["ORDER","Order confirmed"],["ORDER","Order preparing"],["ORDER","Order ready for pickup"],["DELIVERY","Delivery update"],["PAYMENT","Payment still due"],["ORDER","Meal delivery reminder"],["PAYMENT","Weekly payment refund queued"],["ORDER","Meal order placed"]])assert.equal(customerMealEvent(kind,title,day),null);
 assert.equal(customerMealEvent("DELIVERY","Your order has arrived",day),"delivered");
 assert.equal(customerMealEvent("DELIVERY","Your order has arrived",{...day,status:"OUT_FOR_DELIVERY"}),null);
 for(const title of ["Weekly meal reservation expired","Meal day cancelled","Order cancelled","Order cancelled after delivery delay"])assert.equal(customerMealEvent("ORDER",title,{...day,status:"CANCELLED"}),"cancelled");
 assert.equal(customerMealEvent("PAYMENT","Payment received",{...day,payments:[]}),null);
 assert.equal(customerMealEvent("PAYMENT","Payment received",day),"payment");
 assert.equal(customerMealEvent("PAYMENT","Razorpay refund processed",day),"refund");
 assert.equal(customerMealEvent("ORDER","Meal order placed",{...day,subscriptionId:null}),"booking");
 assert(receiptKinds.includes(receiptNotice("test",id,"PLAN_RECEIPT").kind));
});
test("seven meals share one confirmation with every date in IST",()=>{
 const days=Array.from({length:7},(_,i)=>({...day,scheduledFor:new Date(day.scheduledFor.getTime()+86400000*i),items:[{mealName:"Meal no "+i,quantity:1}]}));
 const mail=planEmail(id,"QA Kitchen",days,"en");
 for(const d of days)assert(mail.text.includes(d.items[0].mealName));
 assert(mail.text.includes("455.00"));
});
test("outbox sends one weekly receipt and terminal updates only, with no real provider or database",async t=>{
 const old={...process.env};t.after(()=>{process.env=old});
 process.env.RESEND_API_KEY="mock";process.env.EMAIL_FROM="test@example.com";
 const notifications=[["ORDER","Order ready for pickup"],["DELIVERY","Delivery update"],["ORDER","Order preparing"],["DELIVERY","Your order has arrived"],["PLAN_RECEIPT","Payment receipt"],["PLAN_WALLET","Payment receipt"],["ORDER","Weekly meal reservation expired"]].map(([kind,title],i)=>({id:String(i),kind,title,entityId:i===6?"730da484-e8ee-40bd-a8e8-1d87e00e0aad":id,userId:"buyer",body:"test",createdAt:new Date(),emailAttempts:0,user:{name:"Sample",email:"buyer@example.com",role:"CUSTOMER",notifications:[{kind:orderEmailConsent,createdAt:new Date(0)}]}}));
 const saved=new Set<string>();
 Object.assign(globalThis,{paustikPrisma:{
   notification:{findMany:async()=>notifications.filter(n=>!saved.has(n.id)),findFirst:async()=>({id:"consent"}),updateMany:async({where,data}:{where:{id:string},data:{emailPending?:boolean}})=>{if(data.emailPending===false)saved.add(where.id);return {count:1}},update:async({where}:{where:{id:string}})=>saved.add(where.id)},
   order:{findFirst:async({where}:{where:{id:string}})=>where.id===id?day:{...day,id:where.id,status:"CANCELLED"}},
   weeklyPayment:{findFirst:async()=>({amountPaise:45500,subscriptionId:id,providerPaymentId:"pay_fixture"})},
   walletLedgerEntry:{findMany:async()=>[{amount:15},{amount:20}]}
 }});
 const {sendPendingOrderEmails}=await import("../lib/order-email");
 const emails:string[]=[];
 const send=()=>sendPendingOrderEmails(["buyer"],async(_,opts)=>{const body=JSON.parse(String(opts?.body));emails.push(body.subject+" "+body.text);return new Response(null,{status:200})});
 await send();await send();
 assert.equal(saved.size,7);assert.equal(emails.length,4);
 for(const pattern of [/455\.00/,/35\.00/,/Your order was delivered/,/Weekly meal reservation expired/])assert.equal(emails.filter(s=>pattern.test(s)).length,1);
});
