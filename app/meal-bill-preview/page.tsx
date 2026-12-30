import {notFound} from "next/navigation";
import {previewMealBill} from "@/lib/meal-bill-preview";
export const dynamic="force-dynamic";
export default function MealBillPreview(){
 if(process.env.VERCEL_ENV!=="preview")notFound();
 const lines=[1,1,2].map((day,i)=>({key:String(i),kind:"meal" as const,kitchenId:"sample",addressId:"sample",quantity:1,
 scheduledFor:new Date(Date.UTC(2027,0,day,7)),unitFoodPaise:10000,distanceMeters:4000,configuredDeliveryPaise:null,
 planId:i===2?"sample-plan":undefined}));
 const money=(p:number)=>"₹"+(p/100).toFixed(2);
 return <main style={{background:"linear-gradient(150deg,#fff5e7,#d9f4ea)",minHeight:"100dvh",color:"#143b31",padding:"32px 5vw"}}>
 <div style={{maxWidth:800,margin:"auto"}}>
 <small>PAUSTIK · PRICE PREVIEW ONLY</small><h1>Three meals, two deliveries</h1>
 <p>1 January · Paneer and chicken · ₹200<br/>2 January · One meal · ₹100</p>
 <p>Same kitchen and address, 4 km away. No coupons or wallet credit. GST is illustrative and is not collected.</p>
 <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,290px),1fr))",gap:16,marginTop:20}}>
 {(["prepaid","delivery"] as const).map(mode=>{
 const bill=previewMealBill(lines,{firstOrderEligible:false},mode,true);
 return <section key={mode} style={{padding:20,borderRadius:18,background:"#ffffffb8"}}>
 <h2>{mode==="delivery"?"Pay on delivery":"Pay once"}</h2>
 {Object.entries({"Food":bill.foodPaise,"Delivery · 2 trips":bill.deliveryPaise,"Platform fee":bill.platformPaise,
 "Pay on delivery fee":bill.collectionFeePaise,"Before GST":bill.totalPaise-bill.gstPaise,"GST preview · 5%":bill.gstPaise}).map(([label,n])=>
 <div key={label} style={{display:"flex",justifyContent:"space-between",paddingBlock:6}}><span>{label}</span><b>{money(n)}</b></div>)}
 <h2>{money(bill.totalPaise)}</h2>
 {mode==="delivery"?bill.trips.map((trip,i)=><p key={trip.key}>{i+1} January · QR payment {money(trip.duePaise)}</p>):<p>One payment after kitchen acceptance.</p>}
 </section>;
 })}</div></div></main>;
}
