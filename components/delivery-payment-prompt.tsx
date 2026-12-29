"use client";
import {useRouter} from "next/navigation";
import {DeliveryPaymentQr} from "./delivery-payment-qr";
import {RazorpayPayment} from "./razorpay-payment";
import {UiText} from "./ui-language";

export function DeliveryPaymentPrompt({orderId,duePaise,audience}:{orderId:string;duePaise:number;audience:"rider"|"customer"}){
 const router=useRouter();
 const refresh=async()=>{window.dispatchEvent(new Event("paustik-orders-refresh"));window.dispatchEvent(new Event("paustik-notifications-changed"));router.refresh();};
 if(duePaise<=0)return null;
 return <section className="profit-report" aria-label="Delivery payment"><strong><UiText text="Payment required before handover"/></strong>
   <DeliveryPaymentQr orderId={orderId} paid={false} due={duePaise} ready audience={audience} refresh={refresh}/>
   {audience==="customer"&&<RazorpayPayment orderId={orderId} walletDuePaise={duePaise} onPaid={()=>void refresh()}/>}
 </section>;
}
export function CustomerDeliveryCode({code}:{code:string}){
 return <div className="handover-code"><span><UiText text="Your delivery OTP"/></span><strong>{code}</strong><small><UiText text="Share with your assigned courier only when the order arrives. This is not a payment OTP."/></small></div>;
}
