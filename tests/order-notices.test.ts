import {orderGreeting} from "../lib/order-greeting";
import {test} from "node:test";
import assert from "node:assert/strict";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {AppRouterContext} from "next/dist/shared/lib/app-router-context.shared-runtime";
import {OrdersRefresh} from "../components/orders-refresh";
import {offersEmailConsent,orderEmailConsent} from "../lib/customer-email-kinds";

const fixtureId="91abe412-0000-4000-8000-000000000001";
const prisma={order:{findFirst:async()=>({id:fixtureId,orderNumber:"PS-123",status:"CONFIRMED",paymentStatus:"CAPTURED",scheduledFor:new Date(),currency:"INR",subtotal:100,deliveryFee:0,discountAmount:0,taxAmount:0,totalAmount:100,kitchen:{name:"Fixture"},items:[],payments:[{amount:100,capturedAt:new Date()}]})},notification:{findMany:()=>[],findFirst:()=>null,updateMany:()=>null,update:()=>null},$transaction:()=>null};
Object.assign(globalThis,{paustikPrisma:prisma});

test("order refresh has a fixed icon and an accessible name, with no wrapping text",()=>{
 const html=renderToStaticMarkup(createElement(AppRouterContext.Provider,{value:{} as never},createElement(OrdersRefresh,{active:true})));
 assert.match(html,/aria-label="Refresh orders"/);
 assert.match(html,/<svg/);
 assert.doesNotMatch(html,/>Refresh orders</);
});

test("checkout changes only order preferences",async t=>{
 const created:string[]=[];
 const tx={ $queryRaw:async()=>[],notification:{
  findMany:async()=>[{kind:offersEmailConsent}],
  create:async({data}:{data:{kind:string}})=>created.push(data.kind),
  deleteMany:()=>assert.fail("must preserve offers"),
 }};
 t.mock.method(prisma,"$transaction",async(fn:(value:typeof tx)=>Promise<void>)=>fn(tx));
 const {saveCustomerEmailSettings}=await import("../lib/customer-email-journey");
 await saveCustomerEmailSettings("buyer",{orders:true});
 assert.deepEqual(created,[orderEmailConsent]);
});

test("only opted-in order updates reach the provider and retries share a claim",async t=>{
 const before=new Date(Date.now()-1000);
 const item={id:"n1",entityId:fixtureId,kind:"PAYMENT",title:"Payment received",body:"PS-123",createdAt:new Date(),userId:"buyer",
  user:{name:"Asish Example",role:"CUSTOMER",email:"buyer@example.com",notifications:[{createdAt:before}]}};
 const old={...process.env};
 t.after(()=>{process.env=old;});
 process.env.RESEND_API_KEY="mock";
 process.env.EMAIL_FROM="help@example.com";
 let claimed=false, sent=0, saved=0, consent=false;
 t.mock.method(prisma.notification,"findMany",async()=>[item]);
 t.mock.method(prisma.notification,"findFirst",async()=>consent?{id:"ok"}:null);
 t.mock.method(prisma.notification,"updateMany",async()=>{if(claimed)return {count:0};claimed=true;return {count:1};});
 t.mock.method(prisma.notification,"update",async()=>{saved++;});
 const {sendPendingOrderEmails}=await import("../lib/order-email");
 const run=()=>sendPendingOrderEmails(["buyer"],async(_,options)=>{
  const message=JSON.parse(String(options?.body));
  assert.equal(message.to[0],item.user.email);
  assert.match(message.text,/PS-123/);
  assert.match(message.subject,/Payment received.*PS-123/);
  assert.ok(message.text.includes("/order-updates/"+fixtureId));
  assert.equal(new Headers(options?.headers).get("Idempotency-Key"),"paustik-notification/n1");
  sent++;
  return new Response(null,{status:200});
 });
 await run();
 assert.equal(sent,0);
 consent=true;
 await Promise.all([run(),run()]);
 assert.equal(sent,1);
 assert.equal(saved,1);
});

test("order greetings use the signed-in first name and the right action",()=>{
 assert.equal(orderGreeting("Asish Example","CONFIRMED"),"Hello Asish, your order has been accepted.");
 assert.match(orderGreeting("Sonali Example","MOTHER_PREPARING"),/^Hello Sonali, you’ve started/);
 assert.match(orderGreeting("A Roy","RIDER_DELIVERED"),/completed the delivery/);
 assert.match(orderGreeting("ରାମ","PICKED_UP","or"),/^ନମସ୍କାର ରାମ,/);
 assert.match(orderGreeting("अमन","CONFIRMED","hi"),/^नमस्ते अमन,/);
 assert.equal(orderGreeting("person@example.com","OUT_FOR_DELIVERY"),"Hello, your order is on the way.");
});

test("a paid meal reminder shows the kitchen and delivery time with a secure order link", async () => {
 const {transactionalOrderEmail}=await import("../lib/order-email");
 const {isCurrentPaidMealReminder,paidMealReminderTitle}=await import("../lib/meal-reminder-email");
 const now=new Date("2026-12-22T06:00:00Z");
 const order={
  id:"00000000-0000-4000-8000-000000000012",orderNumber:"TEST-LIFE-REMINDER-12",
  paymentStatus:"CAPTURED",status:"PREPARING",scheduledFor:new Date("2026-12-22T07:00:00Z"),
  kitchen:{name:"Rise Alpha Practice Kitchen"},currency:"INR",subtotal:"100",deliveryFee:"0",discountAmount:"0",
  taxAmount:"0",totalAmount:"100",items:[],payments:[],
 };
 assert.equal(isCurrentPaidMealReminder(order,now),true);
 assert.equal(isCurrentPaidMealReminder({...order,paymentStatus:"PENDING"},now),false);
 assert.equal(isCurrentPaidMealReminder({...order,status:"CANCELLED"},now),false);
 assert.equal(isCurrentPaidMealReminder(order,order.scheduledFor),false);
 const reminder=transactionalOrderEmail({kind:"ORDER",title:paidMealReminderTitle,body:"Fixture"} ,order,"CUSTOMER");
 assert.match(reminder.subject,/Meal delivery reminder/);
 assert.match(reminder.text,/Rise Alpha Practice Kitchen/);
 assert.match(reminder.text,/12:30.*IST/i);
 assert.match(reminder.text,/https:\/\/paustik\.in\/order-updates\/00000000-0000-4000-8000-000000000012/);
 assert.doesNotMatch(reminder.text,/Pay securely|Payment receipt/);
});
