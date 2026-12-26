import {brandedEmail} from "./branded-email";
import type {UiLanguage} from "./ui-translations";

type Day={scheduledFor:Date;totalAmount:unknown;paymentStatus:string;status:string;weeklyPaymentDueAt:Date|null;items:{mealName:string;quantity:number}[]};
export function planEmail(id:string,kitchen:string,days:Day[],language:UiLanguage){
 const tr=(en:string,hi:string,or:string)=>language==="hi"?hi:language==="or"?or:en;
 const date=new Intl.DateTimeFormat(language==="hi"?"hi-IN":language==="or"?"or-IN":"en-IN",{day:"numeric",month:"short",year:"numeric",hour:"numeric",minute:"2-digit",timeZone:"Asia/Kolkata"});
 const amount=(paise:number)=>"₹"+(paise/100).toFixed(2);
 const subject=tr("Your meal plan","आपकी भोजन योजना","ଆପଣଙ୍କ ଭୋଜନ ଯୋଜନା")+" · "+kitchen;
 let total=0;
 const lines:[string,string][]=days.map(d=>{
  const cancelled=["CANCELLED","FAILED"].includes(d.status);
  const paise=Math.round(Number(d.totalAmount)*100);
  if(!cancelled)total+=paise;
  const state=cancelled?tr("Cancelled","रद्द","ବାତିଲ"):d.paymentStatus==="CAPTURED"?tr("Paid","भुगतान हुआ","ଦେୟ ସମ୍ପୂର୍ଣ୍ଣ"):
    d.weeklyPaymentDueAt?tr("Pay by ","इससे पहले भुगतान करें ","ଏହା ପୂର୍ବରୁ ଦିଅନ୍ତୁ ")+date.format(d.weeklyPaymentDueAt)+" IST":tr("Pending","बाकी","ବାକି");
  return [date.format(d.scheduledFor)+" IST",[d.items.map(i=>i.quantity+" × "+i.mealName).join(", "),amount(paise),state].join(" · ")];
 });
 lines.push([tr("Plan total","कुल","ମୋଟ"),amount(total)]);
 return {subject,...brandedEmail({language,title:subject,category:"Paustik",intro:kitchen,lines,
  path:"/customer/orders?plans=1#plan-"+id,action:tr("View details","विवरण देखें","ବିବରଣୀ ଦେଖନ୍ତୁ"),
  note:tr("Only unpaid meals expire at their individual deadlines.","समय सीमा पर केवल बिना भुगतान वाला भोजन रद्द होगा।","ସମୟ ସୀମାରେ କେବଳ ଦେୟ ବାକି ଥିବା ଭୋଜନ ବାତିଲ ହେବ।"),preferences:true})};
}

export function kitchenDigest(rows:{scheduledFor:Date;items:{quantity:number}[]}[]){
 const orders=rows.length;
 const servings=rows.reduce((n,d)=>n+d.items.reduce((a,i)=>a+i.quantity,0),0);
 const next=rows[0]?.scheduledFor.toLocaleTimeString("en-IN",{timeZone:"Asia/Kolkata",hour:"2-digit",minute:"2-digit"});
 return {title:"Today's paid meal plans",body:orders+" "+(orders===1?"order":"orders")+" · "+servings+" "+(servings===1?"serving":"servings")+" · "+next+" IST. Review orders."};
}
