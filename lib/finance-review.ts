import {ORDER_COMMISSION_REFERENCE,hasOrderCommission} from "./order-commission";
import {toPaise} from "./weekly-payout-policy";
type Money={toString():string};
type Entry={amount:Money};
const sum=(rows:Entry[])=>rows.reduce((n,e)=>n+toPaise(e.amount),0);
type Order={
 orderNumber:string; scheduledFor:Date; subscriptionId:string|null; status:string; policySnapshot:unknown;
 subtotal:Money;totalAmount:Money;taxAmount:Money;discountAmount:Money;
 kitchen:{name:string};delivery:{agent:{user:{name:string}}|null}|null;
 payments:(Entry & {provider:string;capturedAt:Date|null;idempotencyKey:string|null;weeklyPayment:{providerOrderRef:string}|null;sourceRefund:{amountPaise:number;status:string}|null})[];
 walletEntries:(Entry & {direction:string;reference:string})[];
 earnings:{beneficiaryRole:string;status:string;payoutId:string|null;netAmount:Money;postDeliveryCommissionAmount?:Money}[];
 ledgerEntries: (Entry & {reference:string|null;metadata?:unknown})[];
};
// One row per order, including each meal day. Never recompute historic charges with current rates.
export function reviewOrder(o:Order){
 const snap=o.policySnapshot as Record<string,unknown>|null;
 const historical=(key:string)=>{
   const n=snap?.[key];return typeof n==="number"&&Number.isSafeInteger(n)&&n>=0?n:null;
 };
 const captured=o.payments.filter(p=>p.capturedAt);
 const gateway=sum(captured.filter(p=>p.provider==="razorpay"&&(p.weeklyPayment?.providerOrderRef??p.idempotencyKey)?.startsWith("razorpay:live:order_")));
 const cash=sum(captured.filter(p=>p.provider==="cash_on_delivery"));
 const debit=sum(o.walletEntries.filter(e=>e.direction==="DEBIT"));
 const credits=o.walletEntries.filter(e=>e.direction==="CREDIT");
 const savings=sum(credits.filter(e=>e.reference.startsWith("group-saving:")));
 const returned=sum(credits)-savings;
 const refunded=sum(o.ledgerEntries.filter(e=>e.reference?.startsWith("razorpay-refund:")));
 const outstanding=o.payments.reduce((n,p)=>n+(p.sourceRefund&&p.sourceRefund.status!=="PROCESSED"?p.sourceRefund.amountPaise:0),0);
 const earnings=o.earnings.filter(e=>e.status!=="REVERSED");
 const payable=(role:string)=>earnings.filter(e=>e.beneficiaryRole===role&&["PENDING","AVAILABLE"].includes(e.status)).reduce((n,e)=>n+toPaise(e.netAmount),0);
 const reserved=earnings.filter(e=>e.payoutId&&e.status==="AVAILABLE").reduce((n,e)=>n+toPaise(e.netAmount),0);
 const earned=(role:string)=>{const e=earnings.find(e=>e.beneficiaryRole===role);return e?toPaise(e.netAmount):null;};
 const total=toPaise(o.totalAmount), funded=gateway+cash+debit;
 const delivered=o.status==="DELIVERED";
 const dispute=o.ledgerEntries.some(e=>e.reference?.startsWith("dispute:"));
 const audit=o.ledgerEntries.find(e=>e.reference?.startsWith(ORDER_COMMISSION_REFERENCE));
 const additional=earnings.reduce((n,e)=>n+toPaise(e.postDeliveryCommissionAmount??0),0);
 const reconciled=!dispute&&delivered&&funded===total&&!refunded&&!outstanding&&!returned;
 const commissionReview=hasOrderCommission(snap)&&delivered&&(!audit||toPaise(audit.amount)!==additional||Boolean((audit.metadata as {reviewRequired?:boolean}|null)?.reviewRequired));
 return {order:o.orderNumber,day:new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Kolkata"}).format(o.scheduledFor),
  kitchen:o.kitchen.name,rider:o.delivery?.agent?.user.name??"Unassigned",
  service:o.subscriptionId?"Plan":o.orderNumber.startsWith("PP-")?"Product":"Meal",status:o.status,
  food:toPaise(o.subtotal),customerDelivery:historical("customerDeliveryPaise"),kitchenDelivery:historical("kitchenDeliveryPaise"),
  deliveryValueBasis:historical("deliveryValueBasisPaise"),deliveryCapSaving:historical("deliveryCapSavingPaise"),deliveryValueSaving:historical("deliveryValueSavingPaise"),deliveryPromoKitchen:historical("deliveryPromoKitchenPaise"),deliveryPromoPaustik:historical("deliveryPromoPaustikPaise"),
  discount:toPaise(o.discountAmount),tax:toPaise(o.taxAmount),total,gateway,cash,debit,funded,
  refunded,outstanding,returned,savings,walletChange:returned+savings-debit,
  kitchenEarned:earned("MOTHER"),riderEarned:earned("DELIVERY_AGENT"),
  kitchenPayable:payable("MOTHER"),riderPayable:payable("DELIVERY_AGENT"),reserved,
  disputeReview:dispute?"Required":"",postDeliveryCommission:reconciled&&!commissionReview?additional:null,commissionReview:commissionReview?"Required":"",gross:reconciled&&!commissionReview&&historical("platformFeePaise")!==null?historical("platformFeePaise")!+additional:null,
  difference:funded-total};
}
export type FinanceRow=ReturnType<typeof reviewOrder>;
export function financeCsv(rows:FinanceRow[]){
 const quote=(v:unknown)=>typeof v==="number"?String(v):'"'+String(v??"").replace(/^[\s]*[=+@-]/,"'$&").replaceAll('"','""')+'"';
 return rows.length?[Object.keys(rows[0]).join(","),...rows.map(r=>Object.values(r).map(quote).join(","))].join("\r\n"):"";
}
