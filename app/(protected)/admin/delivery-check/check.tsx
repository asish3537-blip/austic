"use client";
import { useState } from "react";
import { DeliveryChimeControl, useDeliveryChime, useUpcomingChime, useOfferRing } from "@/components/delivery-chime";
import { OrderCalls } from "@/components/order-calls";
import { orderContacts } from "@/lib/order-calling";

const kitchen = {id:"k",name:"Practice kitchen",role:"MOTHER",phone:"+911000000002",addresses:[],status:"ACTIVE"};
const rider = {...kitchen,id:"r",role:"DELIVERY_AGENT",phone:"+911000000003"};
const views = {
  Customer:{id:"c",role:"CUSTOMER"},
  "Paustik Kitchen":kitchen,
  "ASAP Delivery":rider,
};
const steps = ["ORDER_PLACED","CONFIRMED","READY_FOR_PICKUP","DELIVERY_ASSIGNED","DELIVERED"];
export default function DeliveryCheck(){
  const [view,setView]=useState<keyof typeof views>("Customer");
  const [step,setStep]=useState(-1);
  const [preview,setPreview]=useState("");
  const chime=useDeliveryChime("practice");
  const ready=view==="ASAP Delivery" && step===2;
  useOfferRing(chime,ready?"practice-meal":undefined);
  useUpcomingChime(chime,view==="ASAP Delivery" && (step===0 || step===1)?"practice-meal":undefined);
  const status=steps[step];
  const order={
    status,customerId:"c",address:{userId:"c",phone:"+911000000001"},mother:{user:kitchen},
    delivery:step>=3?{status:step===3?"ACCEPTED":"DELIVERED",agent:{user:rider}}:null,
  };
  function move(n:number){setStep(n);setPreview("");}
  return <main className="dashboard-shell" style={{maxWidth:640,margin:"auto",padding:20}}>
    <h1>Delivery practice</h1>
    <p>Admin preview · Fictional contacts. No calls, payments, dispatch or push messages. Refresh to reset.</p>
    <div style={{display:"flex",flexWrap:"wrap",gap:8}}>
      {(Object.keys(views) as (keyof typeof views)[]).map(name=>
        <button key={name} type="button" className={view===name?"button":"button button-quiet"} aria-pressed={view===name}
          onClick={()=>{setView(name);setPreview("");}}>{name}</button>)}
    </div>
    <section className="dashboard-card" style={{display:"grid",gap:14,marginBlock:16,padding:20}}>
      <h2>{view}</h2>
      {view==="ASAP Delivery" && <DeliveryChimeControl chime={chime}/>}
      {step>=0 && <strong role="status">Practice lunch · {["Order placed","Confirmed","Ready for pickup","Rider accepted","Delivered"][step]}</strong>}
      {step<0 && view==="Customer" && <button className="button" onClick={()=>move(0)}>Place practice order</button>}
      {view==="Paustik Kitchen" && (step===0||step===1) &&
        <button className="button" onClick={()=>move(step+1)}>{step?"Ready for pickup":"Confirm order"}</button>}
      {ready && <button className="button" onClick={()=>move(3)}>Accept practice job</button>}
      {step===3 && view==="ASAP Delivery" && <button className="button" onClick={()=>move(4)}>Finish practice delivery</button>}
      {step>=1 && step<4 && (view!=="ASAP Delivery"||step===3) &&
        <OrderCalls key={view+step} orderId="practice" status={status}
          practice={{contacts:orderContacts(order,views[view]),preview:setPreview}}/>}
      {preview && <p id="call-preview" role="status">{preview} · Practice only. No call placed.</p>}
    </section>
  </main>;
}
