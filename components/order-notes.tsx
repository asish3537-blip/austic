"use client";

import { useEffect, useId, useState, type FormEvent } from "react";
import { UiText } from "./ui-language";
import { canWriteOrderNote, handoverOptions, type OrderNotes as Notes } from "@/lib/order-notes";

const labels={cooking:"Cooking instructions",delivery:"Delivery instructions",handover:"Handover preference",kitchen:"Note from the kitchen"} as const;
type CustomerField="cooking"|"delivery"|"handover";
type Submit=(input:object)=>Promise<Notes|null>;
type Draft={cooking:string;delivery:string;handover:string};
const initialDraft=(notes:Notes):Draft=>({cooking:notes.cooking??"",delivery:notes.delivery??"",handover:notes.handover??""});

export function CustomerNotesEditor({notes,status,busy,onSave}:{notes:Notes;status:string;busy:boolean;onSave:Submit}){
  const id=useId();
  const [draft,setDraft]=useState(()=>initialDraft(notes));
  const [expanded,setExpanded]=useState<Record<CustomerField,boolean>>({cooking:false,delivery:false,handover:false});
  const canSave=(notes.customerNotesSent??0)<2;
  const canCook=canSave&&canWriteOrderNote("CUSTOMER",status,"cooking");
  const canDeliver=canSave&&canWriteOrderNote("CUSTOMER",status,"delivery");
  const fields:CustomerField[]=[...(canCook?["cooking" as const]:[]),...(canDeliver?["delivery" as const,"handover" as const]:[])];
  const changes={
    ...(canCook&&draft.cooking.trim()!==(notes.cooking??"")?{cooking:draft.cooking.trim()}:{}),
    ...(canDeliver&&draft.delivery.trim()!==(notes.delivery??"")?{delivery:draft.delivery.trim()}:{}),
    ...(canDeliver&&draft.handover!==(notes.handover??"")?{handover:draft.handover}:{}),
  };
  const dirty=Object.keys(changes).length>0;
  async function save(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(!dirty||busy)return;
    // Include the selected handover preference in the same request as either
    // instruction. One successful request uses just one save.
    const saved=await onSave({channel:"customer",...changes,...(canDeliver?{handover:draft.handover}:{})});
    if(saved){setDraft(initialDraft(saved));setExpanded({cooking:false,delivery:false,handover:false});}
  }
  return <>
    {fields.length>0&&<form className="order-note-form" onSubmit={event=>void save(event)}>
      <div className="order-note-options">{fields.map(field=><button key={field} className="order-note-chip" type="button" aria-expanded={expanded[field]} aria-controls={id+"-"+field} onClick={()=>setExpanded(previous=>({...previous,[field]:!previous[field]}))}>
        <UiText text={labels[field]}/>{draft[field]&&!expanded[field]&&<span className="order-note-added" aria-hidden="true">✓</span>}<span className="order-note-expand" aria-hidden="true">{expanded[field]?"−":"+"}</span>
      </button>)}</div>
      {fields.map(field=><div id={id+"-"+field} key={field} hidden={!expanded[field]} className="order-note-field">
        <label><UiText text={labels[field]}/>
          {field==="handover"?<select value={draft.handover} onChange={event=>setDraft(previous=>({...previous,handover:event.target.value}))}><option value=""><UiText text="No preference"/></option>{handoverOptions.map(option=><option key={option} value={option}><UiText text={option}/></option>)}</select>:<textarea rows={2} maxLength={240} value={draft[field]} onChange={event=>setDraft(previous=>({...previous,[field]:event.target.value}))}/>}
        </label>
      </div>)}
      {(dirty||Object.values(expanded).some(Boolean))&&<button type="submit" className="order-note-save" disabled={busy||!dirty}><UiText text={busy?"Saving…":"Save notes"}/></button>}
    </form>}
    {!canCook&&notes.cooking&&<p className="order-note-read"><strong><UiText text={labels.cooking}/></strong><br/>{notes.cooking}</p>}
    {!canDeliver&&(notes.delivery||notes.handover)&&<p className="order-note-read"><strong><UiText text={labels.delivery}/></strong>{notes.delivery&&<><br/>{notes.delivery}</>}{notes.handover&&<><br/><UiText text={notes.handover}/></>}</p>}
    {!canSave&&(canWriteOrderNote("CUSTOMER",status,"cooking")||canWriteOrderNote("CUSTOMER",status,"delivery"))&&<small><UiText text="You can send up to two notes for this delivery."/></small>}
    {notes.kitchen&&<p className="order-note-read"><strong><UiText text={labels.kitchen}/></strong><br/>{notes.kitchen}</p>}
  </>;
}

export function OrderNotes({orderId,status,role}:{orderId:string;status:string;role:string}){
  const [open,setOpen]=useState(false);
  const [notes,setNotes]=useState<Notes|null>(null);
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  const url=`/api/orders/${encodeURIComponent(orderId)}/notes`;
  useEffect(()=>{
    if(!open)return;
    const controller=new AbortController();
    void fetch(url,{cache:"no-store",signal:controller.signal}).then(async response=>{
      if(!response.ok)throw Error();
      const data=await response.json();
      if(!controller.signal.aborted)setNotes(data);
    }).catch(()=>{if(!controller.signal.aborted)setMessage("Order notes are unavailable.");});
    return ()=>controller.abort();
  },[open,url]);

  async function submit(input:object):Promise<Notes|null>{
    if(busy)return null;
    setBusy(true);setMessage("");
    try{
      const response=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(input)});
      const data=await response.json();
      if(!response.ok)throw Error(data.error||"Could not save the note. Reopen the notes and try again.");
      setNotes(data);setMessage("Order note saved");return data;
    }catch(error){setMessage(error instanceof Error?error.message:"Could not save the note. Reopen the notes and try again.");return null;}
    finally{setBusy(false);}
  }
  const contact=role==="CUSTOMER"&&canWriteOrderNote(role,status,"contact");
  const writableKitchen=canWriteOrderNote(role,status,"kitchen");
  return <details className="order-notes" onToggle={event=>{const next=event.currentTarget.open;setOpen(next);if(!next){setNotes(null);setMessage("");}}}>
    <summary className="order-note-summary"><span><UiText text="Order notes"/></span>{role==="CUSTOMER"&&<small><UiText text="Optional"/></small>}</summary>
    {open&&notes&&<div className="order-note-content">
      {role==="CUSTOMER"?<>
        <CustomerNotesEditor notes={notes} status={status} busy={busy} onSave={submit}/>
        {contact&&<button type="button" className="order-note-contact" disabled={busy} aria-pressed={notes.allowCall??false} onClick={()=>void submit({channel:"contact",allowCall:!notes.allowCall})}><UiText text={notes.allowCall?"Stop sharing my number for this order":"Allow kitchen and assigned rider to call me"}/></button>}
        {!notes.cooking&&!notes.delivery&&!notes.handover&&!notes.kitchen&&!canWriteOrderNote(role,status,"customer")&&<p><UiText text="No order notes yet."/></p>}
      </>:<>
        {role==="MOTHER"&&notes.cooking&&<p className="order-note-read"><strong><UiText text={labels.cooking}/></strong><br/>{notes.cooking}</p>}
        {role==="DELIVERY_AGENT"&&(notes.delivery||notes.handover)&&<p className="order-note-read"><strong><UiText text={labels.delivery}/></strong>{notes.delivery&&<><br/>{notes.delivery}</>}{notes.handover&&<><br/><UiText text={notes.handover}/></>}</p>}
        {role==="MOTHER"&&writableKitchen?<details className="order-note-kitchen"><summary><UiText text={labels.kitchen}/></summary><form className="order-note-form" onSubmit={event=>{event.preventDefault();void submit({channel:"kitchen",text:new FormData(event.currentTarget).get("note")});}}><label><UiText text={labels.kitchen}/><textarea name="note" rows={2} maxLength={240} defaultValue={notes.kitchen??""}/></label><button type="submit" className="order-note-save" disabled={busy}><UiText text="Save note"/></button></form></details>:role==="MOTHER"&&notes.kitchen&&<p className="order-note-read"><strong><UiText text={labels.kitchen}/></strong><br/>{notes.kitchen}</p>}
        {!notes.cooking&&!notes.delivery&&!notes.handover&&!notes.kitchen&&!writableKitchen&&<p><UiText text="No order notes yet."/></p>}
      </>}
    </div>}
    {open&&!notes&&!message&&<small><UiText text="Loading…"/></small>}
    {open&&message&&<p className="order-note-message" role="status"><UiText text={message}/></p>}
  </details>;
}
