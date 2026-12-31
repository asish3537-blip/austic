"use client";
import {useEffect,useState} from "react";
import {UiText} from "@/components/ui-language";
type Destination={id:string;kind:"BANK"|"UPI";label:string};
export function PayoutDestinations({selected,onSelect}:{selected:string;onSelect:(id:string)=>void}){
 const [data,setData]=useState<{destinations:Destination[];setupEnabled:boolean;transfersEnabled:boolean;manual?:boolean}|null>(null);
 const [kind,setKind]=useState<"BANK"|"UPI">("BANK"),[editing,setEditing]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[vpa,setVpa]=useState(""),[qrBusy,setQrBusy]=useState(false);
 async function load(){
  const res=await fetch("/api/partner/payout-destinations",{cache:"no-store"});const value=await res.json();
  if(!res.ok)throw new Error(value.error||"Payment details could not load.");
  setData(value);
  return value;
 }
 useEffect(()=>{let alive=true;fetch("/api/partner/payout-destinations",{cache:"no-store"}).then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error);if(alive){setData(d);if(d.manual)setKind("UPI");}}).catch(()=>{if(alive)setMessage("Payment details could not load. Refresh and try again.");});return()=>{alive=false;};},[]);
 async function readQr(file:File){
  setQrBusy(true);setMessage("");setVpa("");
  try{const {decodeUpiImage}=await import("@/lib/upi-qr-image");setVpa(await decodeUpiImage(file));setMessage("UPI address read. Compare it with your payment app before registering.");}
  catch(e){setMessage(e instanceof Error?e.message:"QR could not be read. Enter the UPI ID manually.");}
  finally{setQrBusy(false);}
 }
 async function save(form:HTMLFormElement){
  setBusy(true);setMessage("");
  try{
   const fields=new FormData(form);
   if(kind==="BANK"&&fields.get("accountNumber")!==fields.get("confirmAccount"))throw new Error("The account numbers do not match.");
   const payload=kind==="BANK"?{kind,name:fields.get("name"),accountNumber:fields.get("accountNumber"),ifsc:fields.get("ifsc")}:{kind,vpa:fields.get("vpa")};
   const res=await fetch("/api/partner/payout-destinations",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
   const d=await res.json();if(!res.ok)throw new Error(d.error||"Could not register destination.");
   form.reset();setVpa("");setEditing(false);setMessage(d.message);onSelect(d.destination.id);await load();
  }catch(e){setMessage(e instanceof Error?e.message:"Could not register destination.");}finally{setBusy(false);}
 }
 return <section className="pk-payout-form" aria-label="Payout destination" style={{display:"grid",gap:12}}>
  <h3><UiText text="Payout destination"/></h3>
  {data?<><p><UiText text="Select your saved payout destination."/></p>
  {data.destinations.map(d=><label key={d.id} style={{display:"flex",alignItems:"center",gap:8,minHeight:44,overflowWrap:"anywhere"}}><input type="radio" name="payoutDestination" checked={selected===d.id} onChange={()=>onSelect(d.id)}/>{d.label}</label>)}
  {!data.setupEnabled?<p role="status"><UiText text="Bank and UPI setup is not enabled yet."/></p>:<button className="button button-small" type="button" disabled={busy||qrBusy} onClick={()=>setEditing(v=>!v)}><UiText text={editing?"Cancel":data.manual?"Add or update UPI":"Add or update bank / UPI"}/></button>}
  {!data.transfersEnabled&&!data.manual&&<p role="status"><UiText text="Transfers require Paustik's verified RazorpayX configuration."/></p>}
  {editing&&<form onSubmit={e=>{e.preventDefault();void save(e.currentTarget);}} style={{display:"grid",gap:12}}>
   <div role="group" aria-label="Payout method" style={{display:"flex",gap:8,flexWrap:"wrap"}}>{(data.manual?["UPI"] as const:["BANK","UPI"] as const).map(method=><button key={method} type="button" className={kind===method?"button":"button button-light"} aria-pressed={kind===method} style={{flex:"1 1 120px",minHeight:44}} onClick={()=>setKind(method)}><UiText text={method==="BANK"?"Bank account":"UPI ID"}/></button>)}</div>
   {kind==="BANK"?<><label><UiText text="Account holder name"/><input name="name" autoComplete="off" required maxLength={50}/></label><label><UiText text="Account number"/><input name="accountNumber" inputMode="numeric" autoComplete="off" required pattern="[0-9]{6,35}" /></label><label><UiText text="Confirm account number"/><input name="confirmAccount" inputMode="numeric" autoComplete="off" required pattern="[0-9]{6,35}"/></label><label>IFSC<input name="ifsc" autoComplete="off" required maxLength={11}/></label></>:<><label>UPI ID<input name="vpa" value={vpa} onChange={e=>setVpa(e.target.value)} placeholder="name@bank or decoded UPI QR" autoComplete="off" required maxLength={data.manual?1024:100}/></label>{data.manual&&<label><UiText text="Read UPI QR image"/><input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy||qrBusy} onChange={e=>{const file=e.currentTarget.files?.[0];e.currentTarget.value="";if(file)void readQr(file);}}/><small><UiText text="The image stays on this device. Only the UPI address is saved after you confirm."/></small></label>}</>}
   <p><UiText text="Check the beneficiary carefully. Paustik reviews the destination before transfer; registration does not confirm ownership."/></p>
   <button className="button" type="submit" disabled={busy||qrBusy}><UiText text={busy?"Saving…":qrBusy?"Reading QR…":"Register destination"}/></button>
  </form>}
  </>:<p role="status">Loading payment details…</p>}
  {message&&<p role="status">{message}</p>}
 </section>;
}
