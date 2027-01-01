"use client";
import {hasOwnRider} from "@/lib/kitchen-preflight";
import {useState} from "react";
import {UiText,useUiLanguage} from "@/components/ui-language";
import {AppIcon} from "@/components/app-icon";

type Rider={id:string;name:string;available:boolean;own:boolean;approved:boolean};
type Order={ownFleet?:boolean;id:string;orderNumber:string;status:string;deliveryOfferUntil?:string|null;canRequestDelivery?:boolean;quantity?:number;deliveryArea?:string;scheduledFor?:string};
type Settings={feePaise:number|null;perKmPaise:number|null;ownFleet:boolean;riders:Rider[]};
export function KitchenDeliveryManagement({orders,ownFleet,onChanged}:{orders:Order[];ownFleet:boolean;onChanged:()=>void|Promise<void>}){
 const {language}=useUiLanguage();
 const [data,setData]=useState<Settings|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState("");
 const [mode,setMode]=useState<"ASAP"|"FLAT"|"DISTANCE"|"FREE">("ASAP"),[fee,setFee]=useState("0"),[code,setCode]=useState(""),[orderIds,setOrderIds]=useState<string[]>([]),[riderId,setRiderId]=useState(""),[rate,setRate]=useState("3"),[email,setEmail]=useState(""),[invite,setInvite]=useState("");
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
   const d=await r.json();
   if(r.status===409){
    if(["offer","offerGroup","release"].includes(String(action.action))){setOrderIds([]);setRiderId("");}
    await Promise.allSettled([load(),Promise.resolve().then(onChanged)]);
   }
   if(!r.ok)throw Error(d.error||"Delivery settings could not save.");
   setMessage((action.action==="offer"||action.action==="offerGroup")?"Request sent. The rider has five minutes to accept.":action.action==="release"?"Rider request released.":"Delivery settings saved.");
   if(action.action==="offer"||action.action==="offerGroup"){setOrderIds([]);setRiderId("");}
   if(action.action==="save")setCode("");
   if(action.action==="invite"){setInvite(d.inviteCode||"");setEmail("");}
   await load(action.action==="fee");await onChanged();
  }catch(e){setError(e instanceof Error?e.message:"Delivery settings could not save.");}finally{setBusy(false);}
 }
 const ready=orders.filter(o=>o.status==="READY_FOR_PICKUP"&&o.canRequestDelivery);
 const selection=ready.find(o=>o.id===orderIds[0]);
 const selectedUnits=ready.filter(o=>orderIds.includes(o.id)).reduce((n,o)=>n+(o.quantity??1),0);
 const eligible=data?.riders.filter(r=>!!selection&&r.available&&r.own===Boolean(selection.ownFleet))??[];
 const visibleRiders=data?.riders.filter(r=>!data.ownFleet||r.own)??[];
 const pending=orders.filter(o=>o.deliveryOfferUntil&&o.status==="READY_FOR_PICKUP");
 return <details id="kitchen-delivery-management" className="dashboard-card kitchen-delivery-management" onToggle={e=>{if(e.currentTarget.open&&!data&&!busy)void initialise();}}>
  <summary className="kitchen-dashboard-summary"><AppIcon name="jobs"/><span><strong><UiText text="Delivery management"/></strong><small><UiText text={(data?.ownFleet??ownFleet)?"Own kitchen riders":"ASAP delivery partners"}/> · <UiText text="{count} ready orders" values={{count:ready.length}}/></small></span><span className="kitchen-disclosure-arrow" aria-hidden="true">›</span></summary>
  {busy&&!data?<p role="status"><UiText text="Loading…"/></p>:null}
  {error&&<p role="alert">{error}</p>}{message&&<p role="status"><UiText text={message}/></p>}
  {!data&&!busy&&<button type="button" className="button button-quiet" onClick={()=>void initialise()}><UiText text="Refresh"/></button>}
  {data&&<>
   <form className="kitchen-delivery-settings" onSubmit={e=>{e.preventDefault();void submit(orderIds.length===1?{action:"offer",orderId:orderIds[0],agentId:riderId}:{action:"offerGroup",orderIds,agentId:riderId});}}>
    <h3><UiText text="Assign delivery"/></h3>
    <small><UiText text="Assign nearby ready meals to the same rider for a group trip (maximum five meal units). Own-team orders return to the kitchen if not accepted in five minutes."/></small>
    <div><UiText text="Ready orders"/> · {selectedUnits}/5 <UiText text="meal units"/>{ready.map(o=><label key={o.id}><input type="checkbox" checked={orderIds.includes(o.id)} disabled={busy||(!orderIds.includes(o.id)&&((selectedUnits+(o.quantity??1)>5&&orderIds.length>0)||(orderIds.length>0&&Boolean(o.ownFleet)!==Boolean(selection?.ownFleet))))} onChange={e=>{setOrderIds(current=>e.target.checked?[...current,o.id]:current.filter(id=>id!==o.id));setRiderId("");}}/> {o.orderNumber} · {o.quantity??1}{o.deliveryArea&&<small> · {o.deliveryArea}</small>}{o.scheduledFor&&<small> · {new Date(o.scheduledFor).toLocaleTimeString("en-IN",{timeZone:"Asia/Kolkata",hour:"2-digit",minute:"2-digit"})} IST</small>}</label>)}</div>
    <label><UiText text="Favourite rider"/><select value={riderId} onChange={e=>setRiderId(e.target.value)} required><option value=""><UiText text="Choose rider"/></option>{eligible.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
    <button className="button" disabled={busy||!orderIds.length||!orderIds.every(id=>ready.some(o=>o.id===id))||!eligible.some(r=>r.id===riderId)}><UiText text="Send delivery request"/></button>
    {!ready.length&&<small><UiText text="No unassigned ready orders."/></small>}
   </form>
   {pending.map(o=><div className="kitchen-pending-offer" key={o.id}><span>{o.orderNumber} · <UiText text="Awaiting rider acceptance"/></span><button type="button" className="button button-quiet" disabled={busy} onClick={()=>void submit({action:"release",orderId:o.id})}><UiText text={o.ownFleet?"Cancel rider request":"Release to ASAP"}/></button></div>)}
   <details className="kitchen-delivery-advanced"><summary><UiText text="Riders, fees & settings"/></summary>   <fieldset className="kitchen-delivery-settings kitchen-fleet-options">
    <legend><UiText text="Delivery method for new orders"/></legend>
    <label className="kitchen-fleet-option"><input type="radio" name="kitchen-fleet-mode" checked={!data.ownFleet} disabled={busy} onChange={()=>void submit({action:"fleet",ownFleet:false})}/><span><strong><UiText text="ASAP delivery partners"/></strong><small><UiText text="Use approved ASAP riders or request a favourite."/></small></span></label>
    <label className="kitchen-fleet-option"><input type="radio" name="kitchen-fleet-mode" checked={data.ownFleet} disabled={busy||(!data.ownFleet&&data.riders.filter(r=>r.own).length<100&&!hasOwnRider(data.riders))} onChange={()=>void submit({action:"fleet",ownFleet:true})}/><span><strong><UiText text="Own kitchen riders"/></strong><small><UiText text="Register and assign your own delivery team only."/></small></span></label>
    <small><UiText text="Own-team orders wait for kitchen assignment. Unaccepted offers return to the kitchen, not the public pool."/></small>
    {!data.ownFleet&&!hasOwnRider(data.riders)&&data.riders.filter(r=>r.own).length<100&&<small><UiText text="Register an approved kitchen rider first, then refresh."/></small>}
   </fieldset>
   <form className="kitchen-delivery-settings" onSubmit={e=>{e.preventDefault();void submit({action:"fee",feePaise:mode==="ASAP"?null:mode==="FREE"?0:Math.round(Number(fee)*100),perKmPaise:mode==="DISTANCE"?Math.round(Number(rate)*100):null});}}>
    <h3><UiText text="Delivery charges"/></h3>
    <label><UiText text="Customer delivery fee"/><select value={mode} onChange={e=>setMode(e.target.value as "ASAP"|"FLAT"|"DISTANCE"|"FREE")}><option value="ASAP"><UiText text="Standard Paustik pricing"/></option><option value="FREE"><UiText text="Free delivery"/></option><option value="FLAT"><UiText text="Kitchen flat fee"/></option><option value="DISTANCE"><UiText text="Kitchen distance fee"/></option></select></label>
    {(mode==="FLAT"||mode==="DISTANCE")&&<><label><UiText text="Delivery fee per order (₹)"/><input type="number" min="9" max="200" step="0.01" inputMode="decimal" required value={fee} onChange={e=>setFee(e.target.value)}/></label>
     {mode==="DISTANCE"&&<label><UiText text="Additional fee per kilometre (₹)"/><input type="number" min="0.01" max="200" step="0.01" required value={rate} onChange={e=>setRate(e.target.value)}/></label>}<small><UiText text="Minimum paid fee ₹9. Distance fees are capped at ₹200."/></small></>}
    <small><UiText text="Standard delivery and configured kitchen fees remain separate from automatic promotions. Existing orders keep their prices."/></small><button type="submit" className="button button-quiet" disabled={busy}><UiText text="Save delivery fee"/></button>
   </form>
   <form className="kitchen-delivery-settings" onSubmit={e=>{e.preventDefault();void submit({action:"invite",email});}}>
    <h3><UiText text="Register a kitchen rider"/></h3>
    <label><UiText text="Rider email"/><input type="email" value={email} onChange={e=>setEmail(e.target.value)} required/></label>
    <button className="button button-quiet" disabled={busy}><UiText text="Create registration invitation"/></button>
    {invite&&<><small><UiText text="Share this single-use code privately. The rider enters it during ASAP registration within 48 hours."/></small><input readOnly value={invite} aria-label="Invitation code" onFocus={e=>e.target.select()}/></>}
   </form>
   {!data.ownFleet&&<form className="kitchen-delivery-settings" onSubmit={e=>{e.preventDefault();void submit({action:"save",agentId:code.trim()});}}>
    <h3><UiText text="Favourite riders"/></h3><small>{language==="hi"?"स्वीकृत ASAP राइडर से संपर्क आईडी लें और पसंदीदा राइडर जोड़ें। उपलब्ध होने पर उन्हें प्राथमिकता से डिलीवरी अनुरोध भेजें।":language==="or"?"ଅନୁମୋଦିତ ASAP ରାଇଡରଙ୍କ ଆଇଡି ନେଇ ପ୍ରିୟ ରାଇଡର ଯୋଡନ୍ତୁ। ଉପଲବ୍ଧ ହେଲେ ପ୍ରାଥମିକତା ଡେଲିଭରି ଅନୁରୋଧ ପଠାନ୍ତୁ।":"Ask an approved ASAP rider for their Contact ID. Add them as a favourite to send priority delivery requests when eligible."}</small>
    <label>{language==="hi"?"राइडर संपर्क आईडी":language==="or"?"ରାଇଡର ଆଇଡି":"Rider Contact ID"}<input value={code} onChange={e=>setCode(e.target.value)} required autoComplete="off" autoCapitalize="characters" maxLength={36} placeholder="S123456A"/></label>
    <button className="button button-quiet" disabled={busy||!code.trim()}><UiText text="Add rider"/></button>
   </form>}
   {visibleRiders.length>0?<ul className="kitchen-favourite-rider-list">{visibleRiders.map(r=><li key={r.id}><span><strong>{r.name}</strong><small><UiText text={r.available?"Online":r.approved?"Unavailable":"Pending approval"}/></small></span>{!r.own&&<button type="button" className="button button-quiet" disabled={busy} onClick={()=>void submit({action:"remove",agentId:r.id})}><UiText text="Remove"/></button>}</li>)}</ul>:<p><UiText text="No saved riders yet."/></p>}
   </details>
   <button type="button" className="button button-quiet" disabled={busy} onClick={()=>{void initialise();void onChanged();}}><UiText text="Refresh"/></button>
  </>}
 </details>;
}
