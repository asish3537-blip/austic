export const deliveryStages=["DELIVERY_2","DELIVERY_3"];
export function stageFor(kind:string){return kind==="DELIVERY_2"?2:kind==="DELIVERY_3"?3:0}
export function stageSaving(delivery:number,percent:number,cap:number){
 return Math.max(0,Math.min(delivery,cap,Math.floor(Math.round(delivery*100)*percent/100)/100));
}
export function promoText(c:{code:string;kind:string;value:unknown;maximumDiscount:unknown;endsAt:Date}){
 return c.code+" · "+Number(c.value)+"% off the delivery fee on order "+stageFor(c.kind)+", up to ₹"+Number(c.maximumDiscount)+". Ends "+c.endsAt.toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})+" IST. Subject to availability. Apply in View bill & coupons.";
}