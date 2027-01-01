import {uuidPattern} from "./notification-target";

export const deviceNotificationKinds = ["ORDER","DELIVERY","PAYMENT","ACCOUNT","SYSTEM","PAYOUT","MEAL_PLAN"];
export type DeviceNotice = {kind:string;title:string;body:string;entityId:string|null};
export function deviceNoticePath(id:string) {return uuidPattern.test(id)?`/notifications/open/${id}`:null;}
// Deliberately project known event types, never copy a stored title/body to the lock screen.
// In-app details remain protected by the signed-in recipient's access rules.
export function deviceNoticeCopy(notice:DeviceNotice, role:string, language:unknown) {
 const t=(en:string,hi:string,or:string)=>language==="hi"?hi:language==="or"?or:en;
 const title=notice.title.toLowerCase();
 const view=t("Tap to view details.","विवरण देखने के लिए टैप करें।","ବିବରଣୀ ଦେଖିବାକୁ ଟ୍ୟାପ୍ କରନ୍ତୁ।");
 const result=(headline:string,body=view)=>({title:`Paustik · ${headline}`,body});
 if(notice.kind==="ORDER"){
  if(role==="MOTHER"&&title==="meal request")return result(t("New meal request","नया भोजन अनुरोध","ନୂଆ ଭୋଜନ ଅନୁରୋଧ"));
  if(role==="MOTHER"&&/^(new paid grouped order|meal paid|weekly meal paid|product checkout completed|new paid order|new paid meal order|paid meal order|qr payment on delivery|new single meal · pay on delivery \(upi\))$/.test(title))return result(t("New order to review","नया ऑर्डर देखें","ନୂଆ ଅର୍ଡର ଦେଖନ୍ତୁ"));
  if(title==="order confirmed"||title==="kitchen accepted")return result(t("Your order is confirmed","आपका ऑर्डर पक्का है","ଆପଣଙ୍କ ଅର୍ଡର ନିଶ୍ଚିତ ହୋଇଛି"));
  if(title==="order preparing")return result(t("Your meal is being prepared","आपका भोजन तैयार हो रहा है","ଆପଣଙ୍କ ଭୋଜନ ପ୍ରସ୍ତୁତ ହେଉଛି"));
  if(title==="order ready for pickup")return result(t("Your meal is ready","आपका भोजन तैयार है","ଆପଣଙ୍କ ଭୋଜନ ପ୍ରସ୍ତୁତ"));
  if(title.includes("cancelled")||title==="kitchen declined")return result(t("Your order needs attention","आपके ऑर्डर पर ध्यान दें","ଆପଣଙ୍କ ଅର୍ଡର ପ୍ରତି ଧ୍ୟାନ ଦିଅନ୍ତୁ"));
  if(title.includes("payment pending"))return result(t("Your order is awaiting payment","आपके ऑर्डर का भुगतान बाकी है","ଆପଣଙ୍କ ଅର୍ଡରର ଦେୟ ବାକି ଅଛି"));
  if(role==="CUSTOMER"&&(/^(meal paid|grouped order paid|product order confirmed|order placed)$/.test(title)))return result(t("Your order has been placed","आपका ऑर्डर दर्ज हो गया है","ଆପଣଙ୍କ ଅର୍ଡର ଦିଆଯାଇଛି"),t("Tap to see your order and next steps.","ऑर्डर और अगले चरण देखने के लिए टैप करें।","ଅର୍ଡର ଓ ପରବର୍ତ୍ତୀ ପଦକ୍ଷେପ ଦେଖିବାକୁ ଟ୍ୟାପ୍ କରନ୍ତୁ।"));
  return result(t("Order update","ऑर्डर अपडेट","ଅର୍ଡର ସୂଚନା"));
 }
 if(notice.kind==="DELIVERY"){
  if(title==="your order has arrived")return result(t("Your order has arrived","आपका ऑर्डर पहुँच गया है","ଆପଣଙ୍କ ଅର୍ଡର ପହଞ୍ଚିଛି"));
  if(title==="your rider is nearby")return result(t("Your delivery is nearby","आपकी डिलीवरी पास है","ଆପଣଙ୍କ ଡେଲିଭରି ନିକଟରେ"));
  if(role==="CUSTOMER"&&title==="delivery update"&&/ · out for delivery$/.test(notice.body.toLowerCase()))return result(t("Your order is on the way","आपका ऑर्डर रास्ते में है","ଆପଣଙ୍କ ଅର୍ଡର ଆସୁଛି"));
  if(role==="DELIVERY_AGENT"&&/offer|requested you|upcoming delivery/.test(title))return result(t("Delivery offer update","डिलीवरी ऑफ़र अपडेट","ଡେଲିଭରି ଅଫର ସୂଚନା"));
  return result(t("Delivery update","डिलीवरी अपडेट","ଡେଲିଭରି ସୂଚନା"));
 }
 if(notice.kind==="PAYMENT")return result(title.includes("deadline")?t("Payment reminder","भुगतान रिमाइंडर","ଦେୟ ସ୍ମରଣ") : t("Payment update","भुगतान अपडेट","ଦେୟ ସୂଚନା"));
 if(notice.kind==="MEAL_PLAN")return result(t("Your meal plan update","आपकी भोजन योजना अपडेट","ଆପଣଙ୍କ ଭୋଜନ ଯୋଜନା ସୂଚନା"));
 if(notice.kind==="PAYOUT")return result(t("Payout update","पेवाउट अपडेट","ପେଆଉଟ୍ ସୂଚନା"));
 if(title==="push notification test")return result(t("Notification test","सूचना परीक्षण","ସୂଚନା ପରୀକ୍ଷା"));
 return result(t("Account update","खाता अपडेट","ଆକାଉଣ୍ଟ ସୂଚନା"));
}
// Known operational destinations take priority over generic order links.
export function deviceOperationPath(notice:DeviceNotice,role:string):string|null {
 const {title,body,kind}=notice;
 if(role==="CUSTOMER"&&kind==="PAYMENT"&&title==="Payment deadline approaching")return "/customer/cart";
 if(role==="CUSTOMER"&&kind==="ORDER"&&["Kitchen accepted","Kitchen declined"].includes(title))return "/customer/cart#meal-review";
 if(role==="MOTHER"&&kind==="ORDER"&&title==="Meal request")return "/mother/dashboard#meal-review";
 if(/scoofoo|school pickup|\bSF-/i.test(title+" "+body))return role==="DELIVERY_AGENT"?"/delivery/dashboard#school-deliveries":"/scoofoo/app";
 if(/\bASAP\b/i.test(title))return role==="DELIVERY_AGENT"?"/delivery/dashboard#asap-deliveries":"/asap";
 if(kind==="PAYOUT")return role==="ADMIN"?"/admin/earnings#weekly-payouts":role==="MOTHER"?"/mother/dashboard#partner-payouts":role==="DELIVERY_AGENT"?"/delivery/dashboard#partner-payouts":null;
 if(kind==="ACCOUNT")return "/account/settings";
 return null;
}
