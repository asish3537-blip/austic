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
 id:string;orderNumber:string;status:string;paymentStatus:string;scheduledFor:Date;currency:string;subtotal:{toString():string};deliveryFee:{toString():string};discountAmount:{toString():string};taxAmount:{toString():string};totalAmount:{toString():string};kitchen:{name:string};
 items:{mealName:string;quantity:number;unitPrice:{toString():string};lineTotal:{toString():string}}[];
 payments:{amount:{toString():string};capturedAt:Date|null}[];
};
function inr(value:{toString():string},currency:string){return new Intl.NumberFormat("en-IN",{style:"currency",currency:currency.trim(),maximumFractionDigits:2}).format(Number(value));}
async function orderDetails(notification:{entityId:string|null;userId:string},role:string):Promise<EmailOrder|null>{
 if(!notification.entityId)return null;
 return prisma.order.findFirst({where:{id:notification.entityId,...(role==="MOTHER"?{mother:{userId:notification.userId}}:{customerId:notification.userId})},select:{id:true,orderNumber:true,status:true,paymentStatus:true,scheduledFor:true,currency:true,subtotal:true,deliveryFee:true,discountAmount:true,taxAmount:true,totalAmount:true,kitchen:{select:{name:true}},items:{select:{mealName:true,quantity:true,unitPrice:true,lineTotal:true}},payments:{where:{status:"CAPTURED"},orderBy:{capturedAt:"desc"},select:{amount:true,capturedAt:true}}}});
}
export function transactionalOrderEmail(notification:{title:string;body:string;kind:string},order:EmailOrder|null,role:string,name=""){
 const basic=orderEmailContent(notification,role,name);
 if(!order)return basic;
 const delivered=/delivered|arrived/i.test(notification.title+" "+notification.body)||(notification.kind==="DELIVERY"&&order.status==="DELIVERED");
 const paid=notification.kind==="PAYMENT"||/payment received/i.test(notification.title);
 const items=order.items.map(item=>`• ${item.quantity} × ${item.mealName} — ${inr(item.lineTotal,order.currency)}`).join("\n");
 const date=new Intl.DateTimeFormat("en-IN",{timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"short"}).format(order.scheduledFor)+" IST";
 const bill=`Order: ${order.orderNumber}\nKitchen: ${order.kitchen.name}\nScheduled: ${date}\n\nItems\n${items}\n\nFood subtotal: ${inr(order.subtotal,order.currency)}\nDelivery: ${inr(order.deliveryFee,order.currency)}\nDiscount: −${inr(order.discountAmount,order.currency)}\nTax: ${inr(order.taxAmount,order.currency)}\nOrder total: ${inr(order.totalAmount,order.currency)}\nPayment status: ${order.paymentStatus.toLowerCase().replaceAll("_"," ")}`;
 const payment=order.payments[0];
 const paymentReceipt=paid&&payment?`\n\nPayment received: ${inr(payment.amount,order.currency)}${payment.capturedAt?` · ${new Intl.DateTimeFormat("en-IN",{timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"short"}).format(payment.capturedAt)} IST`:""}\nThis receipt confirms the captured payment for this Paustik order.`:"";
 const feedback=delivered?`\n\nYour order was delivered successfully. Please rate the meal and delivery and share feedback:\nhttps://paustik.in/customer/orders#order-${order.id}`:"";
 const subject=paid?`Paustik · Payment receipt for ${order.orderNumber}`:delivered?`Paustik · Your order was delivered`:basic.subject;
 const customerName=name.replace(/[\r\n]+/g," ").trim();
 const greeting=role==="CUSTOMER"&&customerName?`Hello ${customerName},\n\n`:"";
 return {subject:`Paustik · ${customerName&&role==="CUSTOMER"?customerName+", ":""}${paid?"payment receipt":delivered?"order delivered":"order update"} · ${order.orderNumber}`,text:`${greeting}${notification.title}\n${notification.body}\n\n${bill}${paymentReceipt}${feedback}\n\nOpen your Paustik account: https://paustik.in${role==="MOTHER"?"/mother/dashboard#incoming-orders":"/customer/orders"}\nManage email preferences: https://paustik.in/account/settings#email-preferences`};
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
   const response=await sender("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+config.apiKey,"Content-Type":"application/json","Idempotency-Key":"paustik-notification/"+n.id},body:JSON.stringify({from:config.from,to:[n.user.email],...(welcome?{
    subject:n.title,
    text:n.body+"\n\nExplore Paustik: https://paustik.in/customer/dashboard\nManage email preferences: https://paustik.in/account/settings#email-preferences",
   }:transactionalOrderEmail(n,order,n.user.role,n.user.name))}),cache:"no-store",signal:AbortSignal.timeout(8000)});
   if(response.ok)await prisma.notification.update({where:{id:n.id},data:{emailPending:false,emailSentAt:new Date()}});
   else console.error("Paustik order email not accepted",response.status);
  }catch{console.error("Paustik order email deferred");}
 }));
}
