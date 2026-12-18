import {brandedEmail} from "./branded-email";
import {snapshotFee} from "./settlement";
import {greeting,orderGreeting} from "./order-greeting";
import {prisma} from "@/lib/prisma";
import {emailConfig} from "@/lib/email";
import {orderEmailConsent, welcomeEmailKind} from "@/lib/customer-email-kinds";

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
 policySnapshot?:unknown;id:string;orderNumber:string;status:string;paymentStatus:string;scheduledFor:Date;currency:string;subtotal:{toString():string};deliveryFee:{toString():string};discountAmount:{toString():string};taxAmount:{toString():string};totalAmount:{toString():string};kitchen:{name:string};
 items:{mealName:string;quantity:number;unitPrice:{toString():string};lineTotal:{toString():string}}[];
 payments:{amount:{toString():string};capturedAt:Date|null}[];
};
function inr(value:{toString():string},currency:string){return new Intl.NumberFormat("en-IN",{style:"currency",currency:currency.trim(),maximumFractionDigits:2}).format(Number(value));}
async function orderDetails(notification:{entityId:string|null;userId:string},role:string):Promise<EmailOrder|null>{
 if(!notification.entityId)return null;
 return prisma.order.findFirst({where:{id:notification.entityId,...(role==="MOTHER"?{mother:{userId:notification.userId}}:{customerId:notification.userId})},select:{policySnapshot:true,id:true,orderNumber:true,status:true,paymentStatus:true,scheduledFor:true,currency:true,subtotal:true,deliveryFee:true,discountAmount:true,taxAmount:true,totalAmount:true,kitchen:{select:{name:true}},items:{select:{mealName:true,quantity:true,unitPrice:true,lineTotal:true}},payments:{where:{status:"CAPTURED"},orderBy:{capturedAt:"desc"},select:{amount:true,capturedAt:true}}}});
}
export function senderBrand(kind:string,role:string){return role==="MOTHER"?"Paustik Kitchen":kind==="DELIVERY"?"ASAP Delivery":"Paustik";}
export function transactionalOrderEmail(notification:{title:string;body:string;kind:string},order:EmailOrder|null,role:string,name=""){
 const brand=senderBrand(notification.kind,role);
 const basic=orderEmailContent(notification,role,name);
 if(!order)return {...basic,...brandedEmail({brand,category:"Order update",title:notification.title,intro:notification.body,path:role==="MOTHER"?"/mother/dashboard":/scoofoo|\bSF-/i.test(notification.body)?"/school-tiffins":/\bPP-/i.test(notification.body)?"/customer/purchases":"/customer/orders",action:"View update",note:"This update does not confirm payment.",preferences:role==="CUSTOMER"})};
 const delivered=/delivered|arrived/i.test(notification.title+" "+notification.body)||(notification.kind==="DELIVERY"&&order.status==="DELIVERED");
 const paid=notification.kind==="PAYMENT"||/payment received/i.test(notification.title);
 const date=new Intl.DateTimeFormat("en-IN",{timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"short"}).format(order.scheduledFor)+" IST";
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
 const customer=role==="CUSTOMER",product=order.orderNumber.startsWith("PP-");
 const path=customer?(product?"/customer/purchases":"/customer/orders")+"?history=1#order-"+order.id:product?"/mother/marketplace":"/mother/dashboard#incoming-orders";
 const title=receipt?"Payment received":delivered?"Your order was delivered":notification.title;
 return {subject:brand+" · "+title.replace(/[\r\n]/g," ").slice(0,100)+" · "+order.orderNumber,
  ...brandedEmail({brand,category:receipt?"Payment receipt":"Order update",title,lines,path,preferences:customer,
    intro:(name?"Hello "+name.split(" ")[0]+",\n":"")+(delivered&&customer?"How was your food and delivery? Your feedback helps the kitchen.":notification.body),
    action:delivered&&customer?"Rate your order":customer?"View order":"Open kitchen",
    note:receipt?"Keep this payment receipt for your records. Never share a payment PIN.":"This is an order update. Check payment status before paying. Share a delivery code only at handover."})};
}

// New notifications are the outbox. Older records explicitly remain email_pending=false.
// Provider idempotency plus a bounded lease prevents duplicate mail across retries.
export async function sendPendingOrderEmails(userIds?:string[],sender:typeof fetch=fetch){
 const config=emailConfig();if(!config||userIds?.length===0)return;
 const now=new Date(),since=new Date(now.getTime()-23*3600000),retryBefore=new Date(now.getTime()-60000);
 const pending=await prisma.notification.findMany({where:{...(userIds?{userId:{in:[...new Set(userIds)]}}:{}),emailPending:true,emailSentAt:null,emailAttempts:{lt:3},createdAt:{gte:since},AND:[{OR:[{kind:welcomeEmailKind,user:{role:"CUSTOMER"}},{kind:{in:["ORDER","DELIVERY"]},user:{OR:[{role:"MOTHER"},{role:"CUSTOMER",notifications:{some:{kind:orderEmailConsent}}}]}}, {kind:"PAYMENT",user:{role:"CUSTOMER",notifications:{some:{kind:orderEmailConsent}}}}]}],OR:[{emailAttemptAt:null},{emailAttemptAt:{lt:retryBefore}}],user:{status:"ACTIVE",role:{in:["CUSTOMER","MOTHER"]},emailVerifiedAt:{not:null},email:{not:{endsWith:"@paustik.invalid"}}}},include:{user:{select:{name:true,email:true,role:true,notifications:{where:{kind:orderEmailConsent},select:{createdAt:true},take:1}}}},orderBy:{createdAt:"asc"},take:10});
 await Promise.allSettled(pending.map(async n=>{
  const welcome=n.kind===welcomeEmailKind;
  if(!welcome&&n.user.role==="CUSTOMER"){
   const consent=n.user.notifications[0];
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
   const order=welcome?null:await orderDetails(n,n.user.role);
   if(n.kind==="PAYMENT"&&!order){await prisma.notification.updateMany({where:{id:n.id,emailSentAt:null},data:{emailPending:false}});return;}
   const response=await sender("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+config.apiKey,"Content-Type":"application/json","Idempotency-Key":"paustik-notification/"+n.id},body:JSON.stringify({from:config.from.replace(/^Paustik /,senderBrand(n.kind,n.user.role)+" "),to:[n.user.email],...(welcome?{
    subject:n.title,
    ...brandedEmail({category:"Welcome",title:n.title,intro:n.body,path:"/customer/dashboard",action:"Explore kitchens",note:"You received this because your account was verified. Manage optional offers in email preferences."}),
   }:transactionalOrderEmail(n,order,n.user.role,n.user.name))}),cache:"no-store",signal:AbortSignal.timeout(8000)});
   if(response.ok)await prisma.notification.update({where:{id:n.id},data:{emailPending:false,emailSentAt:new Date()}});
   else console.error("Paustik order email not accepted",response.status);
  }catch{console.error("Paustik order email deferred");}
 }));
}
