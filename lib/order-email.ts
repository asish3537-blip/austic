import {customerMealEvent,receiptKinds,mealReceipt} from "./meal-email-policy";
import {courierOfferTitles,courierOfferEmailKey,eligibleCourierOfferMail} from "./courier-offer-mail-policy";
import {serviceDay} from "./meal-dispatch-day";
import {planEmail} from "./plan-summary";
import { isCurrentPaidMealReminder, paidMealReminderTitle } from "./meal-reminder-email";
import {brandedEmail} from "./branded-email";
import {snapshotFee} from "./settlement";
import {greeting,orderGreeting} from "./order-greeting";
import {prisma} from "@/lib/prisma";
import {emailConfig} from "@/lib/email";
import {applicationEmailKind,orderEmailConsent, welcomeEmailKind} from "@/lib/customer-email-kinds";
import {accountLanguage,languagePreferenceKind} from "./account-language";
import {orderUpdatePath,roleInbox,uuidPattern} from "./notification-target";
import {deliveryUpdateText} from "./delivery-update-copy";
import type {UiLanguage} from "./ui-translations";

export function orderEmailContent(notification:{title:string;body:string},role:string,name=""){
 const product=/product|\bPP-/i.test(notification.title+" "+notification.body);
 const school=/scoofoo|\bSF-/i.test(notification.title+" "+notification.body);
 const path=school?"/school-tiffins":role==="MOTHER"?(product?"/mother/marketplace":"/mother/dashboard#incoming-orders"):(product?"/customer/purchases":"/customer/orders");
 const match=role==="CUSTOMER" && /^Order (confirmed|preparing|ready for pickup|cancelled)$/i.exec(notification.title);
 const headline=match ? orderGreeting(name,match[1].toUpperCase().replaceAll(" ","_")) :
  role==="CUSTOMER"&&notification.title==="Meal order placed"?orderGreeting(name,"ORDER_PLACED"):
  greeting(name)+notification.title;
 const body=match ? "Track the latest status in your account." : notification.body;
 return {subject:"Paustik · "+headline.replace(/[\r\n]/g," ").slice(0,150),text:headline+"\n\n"+body+"\n\nOpen your Paustik account: https://paustik.in"+path+"\n\nManage email preferences: https://paustik.in/account/settings#email-preferences\n\nThis is an order update, not a payment receipt."};
}

type EmailOrder = {
 subscriptionId?:string|null;policySnapshot?:unknown;id:string;orderNumber:string;status:string;paymentStatus:string;scheduledFor:Date;currency:string;subtotal:{toString():string};deliveryFee:{toString():string};discountAmount:{toString():string};taxAmount:{toString():string};totalAmount:{toString():string};kitchen:{name:string};
 items:{mealName:string;quantity:number;unitPrice:{toString():string};lineTotal:{toString():string}}[];
 payments:{amount:{toString():string};capturedAt:Date|null}[];
};
function inr(value:{toString():string},currency:string){return new Intl.NumberFormat("en-IN",{style:"currency",currency:currency.trim(),maximumFractionDigits:2}).format(Number(value));}
async function orderDetails(notification:{entityId:string|null;userId:string},role:string):Promise<EmailOrder|null>{
 if(!notification.entityId||!uuidPattern.test(notification.entityId))return null;
 return prisma.order.findFirst({where:{id:notification.entityId,...(role==="MOTHER"?{mother:{userId:notification.userId}}:role==="DELIVERY_AGENT"?{delivery:{agent:{userId:notification.userId,verificationStatus:"APPROVED"}}}:{customerId:notification.userId})},select:{subscriptionId:true,policySnapshot:true,id:true,orderNumber:true,status:true,paymentStatus:true,scheduledFor:true,currency:true,subtotal:true,deliveryFee:true,discountAmount:true,taxAmount:true,totalAmount:true,kitchen:{select:{name:true}},items:{select:{mealName:true,quantity:true,unitPrice:true,lineTotal:true}},payments:{where:{status:"CAPTURED"},orderBy:{capturedAt:"desc"},select:{amount:true,capturedAt:true}}}});
}
// Offer emails are generic and only sent to a currently eligible rider.
async function currentCourierOffer(userId:string,orderId:string){
 if(!uuidPattern.test(orderId))return false;
 const agent=await prisma.deliveryAgentProfile.findFirst({where:{userId,isAvailable:true,verificationStatus:"APPROVED",user:{status:"ACTIVE",role:"DELIVERY_AGENT",emailVerifiedAt:{not:null},email:{not:{endsWith:"@paustik.invalid"}}}}});
 if(!agent)return false;
 const order=await prisma.order.findFirst({where:{id:orderId,paymentStatus:"CAPTURED",orderNumber:{not:{startsWith:"TEST-LIFE-"}},bulkDeliveryRequest:null,scheduledFor:serviceDay(),status:{in:["CONFIRMED","PREPARING","READY_FOR_PICKUP"]}},select:{kitchenId:true,ownFleet:true,paymentStatus:true,status:true,kitchen:{select:{city:true,latitude:true,longitude:true}},delivery:{select:{agentId:true,acceptedAt:true,kitchenOfferAgentId:true,kitchenOfferExpiresAt:true}},courierDeclines:{where:{agentId:agent.id},select:{orderId:true},take:1}}});
 return !!order&&eligibleCourierOfferMail(order,agent,order.courierDeclines.length>0);
}
export function senderBrand(_kind:string,role:string){return role==="MOTHER"?"Paustik Kitchen":role==="DELIVERY_AGENT"?"ASAP Delivery":"Paustik";}
export function transactionalOrderEmail(notification:{title:string;body:string;kind:string},order:EmailOrder|null,role:string,name="",language:UiLanguage="en"){
 const brand=senderBrand(notification.kind,role);
 const tr=(text:string)=>deliveryUpdateText(text,language);
 const basic=orderEmailContent(notification,role,name);
 if(role==="CUSTOMER"&&notification.title===paidMealReminderTitle&&order){
  const date=new Intl.DateTimeFormat(language+"-IN",{timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"short"}).format(order.scheduledFor)+" IST";
  const title=tr(paidMealReminderTitle);
  return {subject:brand+" · "+title,...brandedEmail({brand,language,category:tr("Delivery update"),title,
    intro:tr("Your meal is paid. Check your order for the latest delivery status."),
    lines:[[tr("Kitchen"),order.kitchen.name],[tr("Scheduled delivery"),date]],
    path:orderUpdatePath(order.id),action:tr("View order"),preferences:true,
    note:tr("Share a delivery code only at handover.")})};
 }
 if(role==="DELIVERY_AGENT"&&notification.kind==="DELIVERY"&&courierOfferTitles.includes(notification.title)){
  const offerTitle=language==="hi"?"नई डिलीवरी उपलब्ध है":language==="or"?"ନୂଆ ଡେଲିଭରି ଉପଲବ୍ଧ":"New delivery available";
  const intro=language==="hi"?"अपने खाते में उपलब्ध डिलीवरी देखें। उपलब्धता बदल सकती है।":language==="or"?"ଆପଣଙ୍କ ଆକାଉଣ୍ଟରେ ଉପଲବ୍ଧ ଡେଲିଭରି ଦେଖନ୍ତୁ। ଉପଲବ୍ଧତା ବଦଳିପାରେ।":"Review the available delivery in your account. Availability may change.";
  return {subject:brand+" · "+offerTitle,...brandedEmail({brand,language,category:tr("Delivery update"),title:offerTitle,intro,path:roleInbox(role),action:tr("View deliveries"),note:tr("Check the current status in your account. This update does not confirm payment."),preferences:false})};
 }
 if(role==="DELIVERY_AGENT")return {subject:brand+" · "+tr("Delivery update"),...brandedEmail({brand,language,category:tr("Delivery update"),title:tr("Delivery update"),intro:tr("Your deliveries have an update. Open your account to see the current assignment and available actions."),path:order?orderUpdatePath(order.id):roleInbox(role),action:tr("View deliveries"),note:tr("This is an order update. Check payment status before paying. Share a delivery code only at handover."),preferences:false})};
 if(!order)return {...basic,...brandedEmail({brand,language,category:tr("Order update"),title:tr(notification.title),intro:language==="en"?notification.body:tr("Check the current status in your account. This update does not confirm payment."),path:role==="MOTHER"?"/mother/dashboard":/scoofoo|\bSF-/i.test(notification.body)?"/school-tiffins":/\bPP-/i.test(notification.body)?"/customer/purchases":"/customer/orders",action:tr("View update"),note:tr("Check the current status in your account. This update does not confirm payment."),preferences:role==="CUSTOMER"})};
 const delivered=notification.kind==="DELIVERY"&&order.status==="DELIVERED"&&notification.title==="Your order has arrived";
 const paid=notification.kind==="PAYMENT"&&["Payment received","Payment recorded"].includes(notification.title);
 const date=new Intl.DateTimeFormat(language+"-IN",{timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"short"}).format(order.scheduledFor)+" IST";
 const amount=(v:{toString():string})=>inr(v,order.currency);
 const lines:[string,string][]=[
  ["Order",order.orderNumber],["Kitchen",order.kitchen.name],["Scheduled",date],
  ...order.items.map((i):[string,string]=>[i.quantity+" × "+i.mealName,amount(i.lineTotal)]),
  ["Food subtotal",amount(order.subtotal)],["Delivery",amount(order.deliveryFee)],
  ["Platform fee",amount(snapshotFee(order.policySnapshot))]
 ];
 if(Number(order.discountAmount)>0)lines.push(["Discount","−"+amount(order.discountAmount)]);
 if(Number(order.taxAmount)>0)lines.push(["Tax",amount(order.taxAmount)]);
 lines.push(["Order total",amount(order.totalAmount)],["Payment status",order.paymentStatus.toLowerCase().replaceAll("_"," ")]);
 const receipt=paid&&order.paymentStatus==="CAPTURED"&&!!order.payments[0]?.capturedAt;
 if(receipt)lines.push(["Payment received",amount(order.payments[0].amount)]);
 const customer=role==="CUSTOMER";
 const path=orderUpdatePath(order.id);
 const title=tr(receipt?"Payment received":delivered?"Your order was delivered":notification.title);
 return {subject:brand+" · "+title.replace(/[\r\n]/g," ").slice(0,100)+" · "+order.orderNumber,
  ...brandedEmail({brand,language,category:tr(receipt?"Payment receipt":"Order update"),title,lines:lines.map(([label,value])=>[tr(label),value]),path,preferences:customer,
    intro:receipt?tr("Payment received"):language==="en"?(name?"Hello "+name.split(" ")[0]+",\n":"")+(delivered&&customer?"How was your food and delivery? Your feedback helps the kitchen.":notification.body):tr("Check the current status in your account. This update does not confirm payment."),
    action:tr(delivered&&customer?"Rate your order":customer?"View order":"Open kitchen"),
    note:tr(receipt?"Keep this payment receipt for your records. Never share a payment PIN.":"This is an order update. Check payment status before paying. Share a delivery code only at handover.")})};
}

// New notifications are the outbox. Older records explicitly remain email_pending=false.
// Provider idempotency plus a bounded lease prevents duplicate mail across retries.
export async function sendPendingOrderEmails(userIds?:string[],sender:typeof fetch=fetch,accountOnly=false){
 const config=emailConfig();if(userIds?.length===0||(accountOnly&&userIds?.length!==1))return;
 if(!config){
   console.error("Paustik email deferred",!process.env.RESEND_API_KEY?.trim()?"RESEND_API_KEY missing":"EMAIL_FROM missing or invalid");
   return;
 }
 const now=new Date(),since=new Date(now.getTime()-23*3600000),retryBefore=new Date(now.getTime()-60000);
 const pending=await prisma.notification.findMany({where:{...(accountOnly?{kind:{in:[welcomeEmailKind,applicationEmailKind]}}:{}),...(userIds?{userId:{in:[...new Set(userIds)]}}:{}),emailPending:true,emailSentAt:null,emailAttempts:{lt:3},createdAt:{gte:since},AND:[{OR:[{kind:welcomeEmailKind,user:{role:"CUSTOMER",status:"ACTIVE"}},{kind:applicationEmailKind,user:{role:{in:["MOTHER","DELIVERY_AGENT"]},status:"PENDING"}},{kind:{in:["ORDER","DELIVERY"]},user:{status:"ACTIVE",OR:[{role:"MOTHER"},{role:"DELIVERY_AGENT",deliveryAgentProfile:{verificationStatus:"APPROVED"}},{role:"CUSTOMER",notifications:{some:{kind:orderEmailConsent}}}]}}, {kind:{in:["PAYMENT","MEAL_PLAN",...receiptKinds]},user:{status:"ACTIVE",role:"CUSTOMER",notifications:{some:{kind:orderEmailConsent}}}}]}],OR:[{emailAttemptAt:null},{emailAttemptAt:{lt:retryBefore}}],user:{role:{in:["CUSTOMER","MOTHER","DELIVERY_AGENT"]},emailVerifiedAt:{not:null},email:{not:{endsWith:"@paustik.invalid"}}}},include:{user:{select:{name:true,email:true,role:true,notifications:{where:{kind:{in:[orderEmailConsent,languagePreferenceKind]}},select:{kind:true,body:true,createdAt:true},orderBy:{createdAt:"desc"},take:2}}}},orderBy:{createdAt:"asc"},take:10});
 const outcomes=await Promise.allSettled(pending.map(async n=>{
  const application=n.kind===applicationEmailKind;
  const welcome=n.kind===welcomeEmailKind||application;
  if(!welcome&&n.user.role==="CUSTOMER"){
   const consent=n.user.notifications.find(pref=>pref.kind===orderEmailConsent)??n.user.notifications.find(pref=>!pref.kind);
   if(!consent||consent.createdAt>n.createdAt){
    await prisma.notification.updateMany({where:{id:n.id,emailSentAt:null},data:{emailPending:false}});
    return;
   }
   const stillOptedIn=await prisma.notification.findFirst({where:{userId:n.userId,kind:orderEmailConsent},select:{id:true}});
   if(!stillOptedIn)return;
  }
  const claimed=await prisma.notification.updateMany({where:{id:n.id,emailPending:true,emailSentAt:null,emailAttempts:{lt:3},OR:[{emailAttemptAt:null},{emailAttemptAt:{lt:retryBefore}}]},data:{emailAttemptAt:now,emailAttempts:{increment:1}}});
  if(!claimed.count)return;
  try{
   const language=accountLanguage(n.user.notifications.find(pref=>pref.kind===languagePreferenceKind)?.body);
   const local=(en:string,hi:string,or:string)=>language==="hi"?hi:language==="or"?or:en;
   const title=application?local(n.title,"आवेदन मिला","ଆବେଦନ ମିଳିଛି"):local(n.title,"Paustik में आपका स्वागत है","Paustik କୁ ସ୍ୱାଗତ");
   const intro=application?local(n.body,"आवेदन की समीक्षा बाकी है। अभी मंज़ूरी नहीं मिली है।","ଆବେଦନ ସମୀକ୍ଷା ବାକି ଅଛି। ଏହା ଅନୁମୋଦନ ନୁହେଁ।"):local(n.body,"ईमेल सत्यापित है। आस-पास का खाना देखने के लिए अपना पता चुनें।","ଇମେଲ୍ ଯାଞ୍ଚ ସରିଛି। ପାଖ ରୋଷେଇଘର ଦେଖିବାକୁ ଠିକଣା ବାଛନ୍ତୁ।");
   const isPlan=n.kind==="MEAL_PLAN";
   const plan=isPlan && n.entityId && n.user.role==="CUSTOMER" ? await prisma.subscription.findFirst({
    where:{id:n.entityId,customerId:n.userId},select:{id:true,kitchen:{select:{name:true}},orders:{
      orderBy:{scheduledFor:"asc"},select:{scheduledFor:true,totalAmount:true,paymentStatus:true,status:true,weeklyPaymentDueAt:true,items:{select:{mealName:true,quantity:true}}}
    }}
   }):null;
   if(isPlan && (!plan?.orders.length || plan.orders.some(day=>day.paymentStatus!=="CAPTURED"))){
     await prisma.notification.updateMany({where:{id:n.id,emailSentAt:null},data:{emailPending:false}});
     return;
   }
   const paymentOnly=receiptKinds.includes(n.kind);
   const discard=async()=>{await prisma.notification.updateMany({where:{id:n.id,emailSentAt:null},data:{emailPending:false}});};
   const offer=n.kind==="DELIVERY"&&courierOfferTitles.includes(n.title);
   if(offer&&(n.user.role!=="DELIVERY_AGENT"||!n.entityId||!await currentCourierOffer(n.userId,n.entityId)))return discard();
   const order=welcome||isPlan||paymentOnly||offer?null:await orderDetails(n,n.user.role);
   if(n.kind==="ORDER" && (!order || order.paymentStatus==="PENDING"))return discard();
   if(n.user.role==="CUSTOMER"&&order&&!customerMealEvent(n.kind,n.title,order))return discard();
   let transaction:ReturnType<typeof mealReceipt>|null=null;
   if(paymentOnly){
     if(!n.entityId||!uuidPattern.test(n.entityId)||n.user.role!=="CUSTOMER")return discard();
     const planPath=(id:string)=>"/customer/orders?plans=1#plan-"+id;
     if(n.kind==="PLAN_RECEIPT"){
       const payment=await prisma.weeklyPayment.findFirst({where:{id:n.entityId,subscription:{customerId:n.userId},capturedAt:{not:null},providerPaymentId:{not:null}},
         select:{subscriptionId:true,amountPaise:true,providerPaymentId:true}});
       if(!payment?.providerPaymentId||payment.amountPaise<=0)return discard();
       transaction=mealReceipt(payment.amountPaise,planPath(payment.subscriptionId),payment.providerPaymentId,language,false);
     }else{
       const weekly=n.kind==="PLAN_WALLET";
       const debits=await prisma.walletLedgerEntry.findMany({where:{userId:n.userId,direction:"DEBIT",...(weekly?
         {subscriptionId:n.entityId,reference:{startsWith:"subscription:"+n.entityId+":order:"}}:
         {orderId:n.entityId,reference:"order:"+n.entityId})},select:{amount:true}});
       const paise=debits.reduce((total,row)=>total+Math.round(Number(row.amount)*100),0);
       if(!Number.isSafeInteger(paise)||paise<=0)return discard();
       transaction=mealReceipt(paise,weekly?planPath(n.entityId):orderUpdatePath(n.entityId),n.entityId,language,true);
     }
   }
   if((n.kind==="PAYMENT"&&!order)||(n.title===paidMealReminderTitle&&!isCurrentPaidMealReminder(order,new Date()))){await prisma.notification.updateMany({where:{id:n.id,emailSentAt:null},data:{emailPending:false}});return;}
   const event=n.user.role==="CUSTOMER"&&order?customerMealEvent(n.kind,n.title,order):null;
   const once=event==="delivered"||event==="cancelled"?event:isPlan?"plan":paymentOnly?n.kind:null;
   const key=offer&&n.entityId?courierOfferEmailKey(n.userId,n.entityId):once&&n.entityId?"paustik-meal/"+n.userId+"/"+n.entityId+"/"+once:"paustik-notification/"+n.id;
   const response=await sender("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+config.apiKey,"Content-Type":"application/json","Idempotency-Key":key},body:JSON.stringify({from:welcome?config.from:config.from.replace(/^Paustik /,senderBrand(n.kind,n.user.role)+" "),to:[n.user.email],...(welcome?{
    subject:title,
    ...brandedEmail({language,category:application?local("Application","आवेदन","ଆବେଦନ"):local("Welcome","स्वागत","ସ୍ୱାଗତ"),title,intro,path:application?"/account/workspaces":"/customer/dashboard",action:application?local("View roles","भूमिकाएँ देखें","ଭୂମିକା ଦେଖନ୍ତୁ"):local("Explore kitchens","रसोई देखें","ରୋଷେଇଘର ଦେଖନ୍ତୁ"),note:local("Account update only. Offers are optional.","यह खाते की सूचना है। ऑफ़र वैकल्पिक हैं।","ଏହା ଖାତା ସୂଚନା। ଅଫର୍ ଇଚ୍ଛାଧୀନ।"),preferences:!application,welcomeBrowserVersion:!application}),
   }:transaction?transaction:plan?planEmail(plan.id,plan.kitchen?.name??"Paustik",plan.orders,language):transactionalOrderEmail(n,order,n.user.role,n.user.name,language))}),cache:"no-store",signal:AbortSignal.timeout(8000)});
   if(welcome){
    const receipt=typeof response.json==="function"?await response.json().catch(()=>null):null;
    const providerId=typeof receipt?.id==="string"&&/^[a-z0-9-]{1,80}$/i.test(receipt.id)?receipt.id:undefined;
    const reason=typeof receipt?.name==="string"&&/^[a-z_]{1,60}$/i.test(receipt.name)?receipt.name:undefined;
    console.info("Paustik account mail",{notification:n.id,providerId,reason,status:response.status,attempt:n.emailAttempts+1,result:response.ok?"accepted":n.emailAttempts>=2?"failed":"retry"});
   }
   if(offer)console.info("Paustik courier offer email",{status:response.status,attempt:n.emailAttempts+1,result:response.ok?"accepted":n.emailAttempts>=2?"failed":"retry"});
   if(response.ok)await prisma.notification.update({where:{id:n.id},data:{emailPending:false,emailSentAt:new Date()}});
   else {
     if(welcome&&n.emailAttempts>=2)await prisma.notification.updateMany({where:{id:n.id,emailSentAt:null,emailAttempts:{gte:3}},data:{emailPending:false}});
     console.error("Paustik order email not accepted",response.status);
   }
  }catch{
    if(welcome&&n.emailAttempts>=2)await prisma.notification.updateMany({where:{id:n.id,emailSentAt:null,emailAttempts:{gte:3}},data:{emailPending:false}}).catch(()=>console.error("Could not close account mail attempt",n.id));
    console.error("Paustik email deferred",{notification:n.id,attempt:n.emailAttempts+1,result:n.emailAttempts>=2?"failed":"retry"});}
 }));
 if(outcomes.some(outcome=>outcome.status==="rejected"))console.error("Paustik notification claim or status update failed");
}
