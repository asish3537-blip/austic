import {brandedEmail} from "./branded-email";
import type {UiLanguage} from "./ui-translations";

export const receiptKinds=["PLAN_RECEIPT","PLAN_WALLET","MEAL_WALLET"];
export function receiptNotice(userId:string,entityId:string,kind:"PLAN_RECEIPT"|"PLAN_WALLET"|"MEAL_WALLET"){
  // A receipt belongs to the existing payment or wallet debit. It is never a second inbox item.
  return {userId,entityId,kind,title:"Payment receipt",body:"View your payment details.",emailPending:true,readAt:new Date()};
}
export function customerMealEvent(kind:string,title:string,order:{status:string;paymentStatus:string;payments:{capturedAt:Date|null}[];subscriptionId?:string|null}){
  if(kind==="ORDER"&&title==="Meal order placed"&&!order.subscriptionId)return "booking";
  if(kind==="DELIVERY"&&title==="Your order has arrived"&&order.status==="DELIVERED")return "delivered";
  if(kind==="ORDER"&&order.status==="CANCELLED"&&["Order cancelled","Meal day cancelled","Weekly meal reservation expired","Order cancelled after delivery delay"].includes(title))return "cancelled";
  if(kind==="PAYMENT"){
    if(title==="Razorpay refund processed")return "refund";
    if(["Payment received","Payment recorded"].includes(title)&&order.paymentStatus==="CAPTURED"&&order.payments.some(p=>p.capturedAt))return "payment";
  }
  return null;
}
export function mealReceipt(paise:number,path:string,reference:string,language:UiLanguage,wallet:boolean){
  const t=(en:string,hi:string,or:string)=>language==="hi"?hi:language==="or"?or:en;
  const title=t("Payment receipt","भुगतान रसीद","ଦେୟ ରସିଦ");
  return {subject:"Paustik · "+title,...brandedEmail({brand:"Paustik",language,category:title,title,
    intro:wallet?t("Wallet balance used","वॉलेट से भुगतान","ୱାଲେଟ୍ ରୁ ଦେୟ"):t("Payment received","भुगतान प्राप्त हुआ","ଦେୟ ମିଳିଛି"),
    lines:[[t("Amount","राशि","ରାଶି"),"₹"+(paise/100).toFixed(2)],[t("Reference","संदर्भ","ସନ୍ଦର୍ଭ"),reference]],
    path,action:t("View details","विवरण देखें","ବିବରଣୀ ଦେଖନ୍ତୁ"),preferences:true,
    note:t("Keep this receipt for your records.","इस रसीद को संभालकर रखें।","ଏହି ରସିଦକୁ ସାଇତି ରଖନ୍ତୁ।")})};
}
