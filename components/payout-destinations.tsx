"use client";
import {useEffect,useState} from "react";
import {UiText} from "@/components/ui-language";
import {confirmedUpiDestination} from "@/lib/upi-address";
type Destination={id:string;kind:"BANK"|"UPI";label:string};
type DestinationData={destinations:Destination[];setupEnabled:boolean;transfersEnabled:boolean;manual?:boolean};
export function PayoutDestinations({selected,onSelect,onLabel,onReady,locked=false}:{selected:string;onSelect:(id:string)=>void;onLabel?:(label:string)=>void;onReady?:(ready:boolean)=>void;locked?:boolean}){
 const [data,setData]=useState<DestinationData|null>(null);
 const [kind,setKind]=useState<"BANK"|"UPI">("BANK"),[editing,setEditing]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[vpa,setVpa]=useState(""),[qrVpa,setQrVpa]=useState(""),[qrBusy,setQrBusy]=useState(false),[confirmed,setConfirmed]=useState(false);
 async function load(){
  const res=await fetch("/api/partner/payout-destinations",{cache:"no-store"});const value=await res.json();
  if(!res.ok)throw new Error(value.error||"Payment details could not load.");
  setData(value);return value as DestinationData;
 }
 useEffect(()=>{let alive=true;fetch("/api/partner/payout-destinations",{cache:"no-store"}).then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error);if(alive){setData(d);if(d.manual)setKind("UPI");}}).catch(()=>{if(alive)setMessage("Payment details could not load. Refresh and try again.");});return()=>{alive=false;};},[]);
 useEffect(()=>{
  if(!data||editing||busy||qrBusy||locked){onReady?.(false);return;}
  const active=data.destinations.find(d=>d.id===selected);
  if(!active){
   onLabel?.("");onReady?.(false);
   if(data.destinations.length===1)onSelect(data.destinations[0].id);
   else if(selected)onSelect("");
   return;
  }
  onLabel?.(active.label);onReady?.(data.setupEnabled);
 },[data,editing,busy,qrBusy,locked,selected,onSelect,onLabel,onReady]);
 function resetEditor(){
  setVpa("");setQrVpa("");setConfirmed(false);setMessage("");setKind(data?.manual?"UPI":"BANK");
 }
 async function readQr(file:File){
  setQrBusy(true);setMessage("");setQrVpa("");setConfirmed(false);
  try{
   const {decodeUpiImage}=await import("@/lib/upi-qr-image");
   const decoded=await decodeUpiImage(file);
   setQrVpa(decoded);setVpa(previous=>previous.trim()?previous:decoded);
  }catch(e){setMessage(e instanceof Error?e.message:"QR could not be read. Enter the UPI ID manually.");}
  finally{setQrBusy(false);}
 }
 let upiValid=false,qrMismatch=false;
 if(data?.manual&&vpa.trim()){
  try{confirmedUpiDestination(vpa,qrVpa||undefined);upiValid=true;}
  catch(e){qrMismatch=e instanceof Error&&e.message==="UPI_MISMATCH";}
 }
 async function save(form:HTMLFormElement){
  if(busy||qrBusy||locked)return;
  setBusy(true);setMessage("");
  try{
   const fields=new FormData(form);
   if(kind==="BANK"&&fields.get("accountNumber")!==fields.get("confirmAccount"))throw new Error("The account numbers do not match.");
   if(data?.manual&&(!confirmed||!upiValid))throw new Error("Check and confirm the UPI ID first.");
   const payload=kind==="BANK"?{kind,name:fields.get("name"),accountNumber:fields.get("accountNumber"),ifsc:fields.get("ifsc")}:{kind,vpa:data?.manual?confirmedUpiDestination(vpa,qrVpa||undefined):fields.get("vpa"),...(data?.manual&&qrVpa?{qrVpa}:{})};
   const res=await fetch("/api/partner/payout-destinations",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
   const d=await res.json();if(!res.ok)throw new Error(d.error||"Could not register destination.");
   form.reset();resetEditor();setEditing(false);setMessage(d.message);await load();onSelect(d.destination.id);
  }catch(e){setMessage(e instanceof Error?e.message:"Could not register destination.");}finally{setBusy(false);}
 }
 return <section className="pk-payout-form" aria-label="Payout destination" style={{display:"grid",gap:10,minWidth:0}}>
  <h3><UiText text="1. Payout destination"/></h3>
  {data?<><p><UiText text={locked?"Your payout is under review. The destination cannot be changed.":"Select or add your own payout destination."}/></p>
  {data.destinations.map(d=><label key={d.id} style={{display:"flex",alignItems:"center",gap:8,minHeight:44,overflowWrap:"anywhere"}}><input type="radio" name="payoutDestination" disabled={locked||editing||busy} checked={selected===d.id} onChange={()=>onSelect(d.id)}/>{d.label}</label>)}
  {!data.setupEnabled?<p role="status"><UiText text="Bank and UPI setup is not enabled yet."/></p>:!locked&&<button className="button button-small" type="button" disabled={busy||qrBusy} onClick={()=>{resetEditor();setEditing(v=>!v);}}><UiText text={editing?"Cancel":data.manual?data.destinations.length?"Update UPI details":"Add UPI ID / QR": "Add or update bank / UPI"}/></button>}
  {!data.transfersEnabled&&!data.manual&&<p role="status"><UiText text="Transfers require Paustik's verified RazorpayX configuration."/></p>}
  {editing&&!locked&&<form onSubmit={e=>{e.preventDefault();void save(e.currentTarget);}} style={{display:"grid",gap:10,minWidth:0}}>
   {!data.manual&&<div role="group" aria-label="Payout method" style={{display:"flex",gap:8,flexWrap:"wrap"}}>{(["BANK","UPI"] as const).map(method=><button key={method} type="button" className={kind===method?"button":"button button-light"} aria-pressed={kind===method} disabled={busy||qrBusy} style={{flex:"1 1 120px",minHeight:44}} onClick={()=>setKind(method)}><UiText text={method==="BANK"?"Bank account":"UPI ID"}/></button>)}</div>}
   {kind==="BANK"?<><label><UiText text="Account holder name"/><input name="name" autoComplete="off" required maxLength={50}/></label><label><UiText text="Account number"/><input name="accountNumber" inputMode="numeric" autoComplete="off" required pattern="[0-9]{6,35}" /></label><label><UiText text="Confirm account number"/><input name="confirmAccount" inputMode="numeric" autoComplete="off" required pattern="[0-9]{6,35}"/></label><label>IFSC<input name="ifsc" autoComplete="off" required maxLength={11}/></label></>:<>
    {data.manual&&<label><UiText text="Upload your UPI QR (optional)"/><input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy||qrBusy} onChange={e=>{const file=e.currentTarget.files?.[0];e.currentTarget.value="";if(file)void readQr(file);}}/><small><UiText text="Read the QR from your UPI app. The image stays on your device; only the decoded address is sent."/></small></label>}
    {qrVpa&&<div role="status" style={{overflowWrap:"anywhere"}}><strong><UiText text="QR address"/></strong> <bdi>{qrVpa}</bdi><button type="button" className="button button-light button-small" disabled={busy||qrBusy} onClick={()=>{setQrVpa("");setConfirmed(false);setMessage("");}}><UiText text="Remove QR"/></button></div>}
    <label>UPI ID<input name="vpa" value={vpa} onChange={e=>{setVpa(e.target.value);setConfirmed(false);}} placeholder="name@bank" autoComplete="off" autoCapitalize="none" spellCheck={false} required maxLength={100} disabled={busy||qrBusy} aria-invalid={qrMismatch}/></label>
    {qrMismatch&&<p role="alert"><UiText text="The QR and UPI ID do not match. Check your payment app."/></p>}
    {qrVpa&&upiValid&&<small><UiText text="✓ QR and entered UPI ID match."/></small>}
    {data.manual&&<label style={{display:"flex",alignItems:"center",gap:8,minHeight:44}}><input type="checkbox" checked={confirmed} disabled={busy||qrBusy||!upiValid} onChange={e=>setConfirmed(e.target.checked)}/><span><UiText text="I checked that this UPI ID belongs to my own receiving account."/></span></label>}
   </>}
   <small><UiText text="Paustik Finance independently checks the beneficiary before paying. Saving a destination does not send money."/></small>
   <button className="button" type="submit" disabled={busy||qrBusy||(data.manual&&(!confirmed||!upiValid))}><UiText text={busy?"Saving…":qrBusy?"Reading QR…":"Save destination & continue"}/></button>
  </form>}
  </>:<p role="status">Loading payment details…</p>}
  {message&&<p role="status">{message}</p>}
 </section>;
}
