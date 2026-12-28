"use client";
import {useState} from "react";
import {UiText} from "@/components/ui-language";
import {AppIcon} from "@/components/app-icon";

type Rider={id:string;name:string;available:boolean;own:boolean;approved:boolean};
type Order={ownFleet?:boolean;id:string;orderNumber:string;status:string;deliveryOfferUntil?:string|null;canRequestDelivery?:boolean};
type Settings={feePaise:number|null;perKmPaise:number|null;ownFleet:boolean;riders:Rider[]};
export function KitchenDeliveryManagement({orders,onChanged}:{orders:Order[];onChanged:()=>void|Promise<void>}){
 const [data,setData]=useState<Settings|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState("");
 const [mode,setMode]=useState<"ASAP"|"FLAT"|"DISTANCE"|"FREE">("ASAP"),[fee,setFee]=useState("0"),[code,setCode]=useState(""),[orderId,setOrderId]=useState(""),[riderId,setRiderId]=useState(""),[rate,setRate]=useState("3"),[email,setEmail]=useState(""),[invite,setInvite]=useState("");
 async function load(reset=false){
  const r=await fetch("/api/mother/delivery-management",{cache:"no-store"});
  const d=await r.json();if(!r.ok)throw Error(d.error||"Delivery settings could not load.");
  setData(d);if(reset){setMode(d.feePaise===null?"ASAP":d.feePaise===0?"FREE":d.perKmPaise?"DISTANCE":"FLAT");setFee(String((d.feePaise||900)/100));setRate(String((d.perKmPaise||300)/100));}
 }
 async function initialise(){setBusy(true);setError("");try{await load(true);}catch(e){setError(e instanceof Error?e.message:"Delivery settings could not load.");}finally{setBusy(false);}}
 async function submit(action:Record<string,unknown>){
  setBusy(true);setError("");setMessage("");
  try{
   const r=await fetch("/api/mother/delivery-management",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(action)});
   const d=await r.json();if(!r.ok)throw Error(d.error||"Delivery settings could not save.");
   setMessage(action.action==="offer"?"Request sent. The rider has five minutes to accept.":action.action==="release"?"Rider request released.":"Delivery settings saved.");
   if(action.action==="save")setCode("");
   if(action.action==="invite"){setInvite(d.inviteCode||"");setEmail("");}
   await load(action.action==="fee");await onChanged();
  }catch(e){setError(e instanceof Error?e.message:"Delivery settings could not save.");}finally{setBusy(false);}
 }
 const ready=orders.filter(o=>o.status==="READY_FOR_PICKUP"&&o.canRequestDelivery);
 const selection=ready.find(o=>o.id===orderId);
 const eligible=data?.riders.filter(r=>!!selection&&r.available&&r.own===Boolean(selection.ownFleet))??[];
 const pending=orders.filter(o=>o.deliveryOfferUntil&&o.status==="READY_FOR_PICKUP");
 return <details id="kitchen-delivery-management" className="dashboard-card kitchen-delivery-management" onToggle={e=>{if(e.currentTarget.open&&!data&&!busy)void initialise();}}>
  <summary><AppIcon name="jobs"/> <UiText text="Delivery management"/></summary>
  {busy&&!data?<p role="status"><UiText text="Loading…"/></p>:null}
  {error&&<p role="alert">{error}</p>}{message&&<p role="status"><UiText text={message}/></p>}
  {!data&&!busy&&<button type="button" className="button button-quiet" onClick={()=>void initialise()}><UiText text="Refresh"/></button>}
  {data&&<>
   <form className="kitchen-delivery-settings" onSubmit={e=>{e.preventDefault();void submit({action:"fee",feePaise:mode==="ASAP"?null:mode==="FREE"?0:Math.round(Number(fee)*100),perKmPaise:mode==="DISTANCE"?Math.round(Number(rate)*100):null});}}>
    <h3><UiText text="Delivery charges"/></h3><small><UiText text="New delivered orders carry a 5% total-order commission shared by kitchen and rider, deducted from earnings only."/></small>
    <label><UiText text="Customer delivery fee"/><select value={mode} onChange={e=>setMode(e.target.value as "ASAP"|"FLAT"|"DISTANCE"|"FREE")}><option value="ASAP"><UiText text="Standard Paustik pricing"/></option><option value="FREE"><UiText text="Free delivery"/></option><option value="FLAT"><UiText text="Kitchen flat fee"/></option><option value="DISTANCE"><UiText text="Kitchen distance fee"/></option></select></label>
    {(mode==="FLAT"||mode==="DISTANCE")&&<><label><UiText text="Delivery fee per order (₹)"/><input type="number" min="9" max="200" step="0.01" inputMode="decimal" required value={fee} onChange={e=>setFee(e.target.value)}/></label>
     {mode==="DISTANCE"&&<label><UiText text="Additional fee per kilometre (₹)"/><input type="number" min="0.01" max="200" step="0.01" required value={rate} onChange={e=>setRate(e.target.value)}/></label>}<small><UiText text="Minimum paid fee ₹9. Distance fees are capped at ₹200."/></small></>}
    <small><UiText text="Your kitchen covers any shortfall in rider pay. Existing orders keep their prices."/></small><button type="submit" className="button button-quiet" disabled={busy}><UiText text="Save delivery fee"/></button>
   </form>
   <div className="kitchen-delivery-settings"><h3><UiText text="Kitchen delivery team"/></h3>
    <label><input type="checkbox" checked={data.ownFleet} disabled={busy} onChange={e=>void submit({action:"fleet",ownFleet:e.target.checked})}/> <UiText text="Assign my own riders only for new orders"/></label>
    <small><UiText text="Own-team orders wait for kitchen assignment. Unaccepted offers return to the kitchen, not the public pool."/></small>
   </div>
   <form className="kitchen-delivery-settings" onSubmit={e=>{e.preventDefault();void submit({action:"invite",email});}}>
    <h3><UiText text="Register a kitchen rider"/></h3>
    <label><UiText text="Rider email"/><input type="email" value={email} onChange={e=>setEmail(e.target.value)} required/></label>
    <button className="button button-quiet" disabled={busy}><UiText text="Create registration invitation"/></button>
    {invite&&<><small><UiText text="Share this single-use code privately. The rider enters it during ASAP registration within 48 hours."/></small><input readOnly value={invite} aria-label="Invitation code" onFocus={e=>e.target.select()}/></>}
   </form>
   {!data.ownFleet&&<form className="kitchen-delivery-settings" onSubmit={e=>{e.preventDefault();void submit({action:"save",agentId:code.trim()});}}>
    <h3><UiText text="Favourite riders"/></h3><small><UiText text="Ask an approved ASAP rider for their rider code. Save your own team or a preferred partner."/></small>
    <label><UiText text="Rider code"/><input value={code} onChange={e=>setCode(e.target.value)} required autoComplete="off" maxLength={36}/></label>
    <button className="button button-quiet" disabled={busy||!code.trim()}><UiText text="Add rider"/></button>
   </form>}
   {data.riders.length>0?<ul className="kitchen-favourite-rider-list">{data.riders.filter(r=>!data.ownFleet||r.own).map(r=><li key={r.id}><span><strong>{r.name}</strong><small><UiText text={r.available?"Online":r.approved?"Unavailable":"Pending approval"}/></small></span>{!r.own&&<button type="button" className="button button-quiet" disabled={busy} onClick={()=>void submit({action:"remove",agentId:r.id})}><UiText text="Remove"/></button>}</li>)}</ul>:<p><UiText text="No saved riders yet."/></p>}
   <form className="kitchen-delivery-settings" onSubmit={e=>{e.preventDefault();void submit({action:"offer",orderId,agentId:riderId});}}>
    <h3><UiText text="Assign delivery"/></h3>
    <small><UiText text="Choose a ready order and an eligible rider. Own-team orders return to the kitchen if not accepted in five minutes."/></small>
    <label><UiText text="Ready order"/><select value={orderId} onChange={e=>{setOrderId(e.target.value);setRiderId("");}} required><option value=""><UiText text="Choose order"/></option>{ready.map(o=><option key={o.id} value={o.id}>{o.orderNumber}</option>)}</select></label>
    <label><UiText text="Favourite rider"/><select value={riderId} onChange={e=>setRiderId(e.target.value)} required><option value=""><UiText text="Choose rider"/></option>{eligible.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
    <button className="button" disabled={busy||!ready.some(o=>o.id===orderId)||!eligible.some(r=>r.id===riderId)}><UiText text="Send delivery request"/></button>
    {!ready.length&&<small><UiText text="No unassigned ready orders."/></small>}
   </form>
   {pending.map(o=><div className="kitchen-pending-offer" key={o.id}><span>{o.orderNumber} · <UiText text="Awaiting rider acceptance"/></span><button type="button" className="button button-quiet" disabled={busy} onClick={()=>void submit({action:"release",orderId:o.id})}><UiText text={o.ownFleet?"Cancel rider request":"Release to ASAP"}/></button></div>)}
   <button type="button" className="button button-quiet" disabled={busy} onClick={()=>{void initialise();void onChanged();}}><UiText text="Refresh"/></button>
  </>}
 </details>;
}
