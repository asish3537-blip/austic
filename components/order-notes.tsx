"use client";

import { useEffect, useState, type FormEvent } from "react";
import { UiText } from "./ui-language";
import { canWriteOrderNote, handoverOptions, type OrderNotes as Notes } from "@/lib/order-notes";

const labels = { cooking:"Cooking instructions", delivery:"Delivery instructions", kitchen:"Note from the kitchen" } as const;
type Channel = keyof typeof labels;

export function OrderNotes({ orderId, status, role }: { orderId:string; status:string; role:string }) {
  const [open,setOpen] = useState(false);
  const [notes,setNotes] = useState<Notes | null>(null);
  const [message,setMessage] = useState("");
  const [busy,setBusy] = useState(false);
  const url = `/api/orders/${encodeURIComponent(orderId)}/notes`;

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    void fetch(url,{cache:"no-store",signal:controller.signal}).then(async response => {
      if (!response.ok) throw Error();
      setNotes(await response.json());
    }).catch(() => { if(!controller.signal.aborted) setMessage("Order notes are unavailable."); });
    return () => controller.abort();
  },[open,url]);

  async function submit(input: object) {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(input)});
      if (!response.ok) throw Error();
      setNotes(await response.json());
      setMessage("Order note saved");
    } catch { setMessage("Could not save the note. Reopen the notes and try again."); }
    finally { setBusy(false); }
  }
  function save(event:FormEvent<HTMLFormElement>,channel:Channel) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    void submit({channel,text:values.get("note"),...(channel==="delivery"?{handover:values.get("handover")}:{})});
  }

  const channels:Channel[] = role === "DELIVERY_AGENT" ? ["delivery"] : role === "MOTHER" ? ["cooking","kitchen"] : ["cooking","delivery","kitchen"];
  return <details className="order-notes" onToggle={event => { const next=event.currentTarget.open; setOpen(next); if(!next){setNotes(null);setMessage("");} }}>
    <summary><UiText text="Order notes"/></summary>
    {open && notes && role === "CUSTOMER" && canWriteOrderNote(role,status,"contact") && <>
      <p><UiText text="{count} of 2 notes sent" values={{count:notes.customerNotesSent ?? 0}}/></p>
      <button type="button" className="plain-button" disabled={busy} aria-pressed={notes.allowCall ?? false} onClick={() => void submit({channel:"contact",allowCall:!notes.allowCall})}>
        <UiText text={notes.allowCall ? "Stop sharing my number for this order" : "Allow kitchen and assigned rider to call me"}/>
      </button>
    </>}
    {open && notes && channels.map(channel => {
      const write = canWriteOrderNote(role,status,channel) && (role !== "CUSTOMER" || (notes.customerNotesSent ?? 0) < 2);
      const handover = channel === "delivery" ? notes.handover : undefined;
      if (!write && !notes[channel] && !handover) return null;
      return write ? <form key={channel} onSubmit={event => void save(event,channel)}>
        <label><UiText text={labels[channel]}/><textarea name="note" rows={2} maxLength={240} defaultValue={notes[channel] ?? ""}/></label>
        {channel === "delivery" && <label><UiText text="Handover preference"/><select name="handover" defaultValue={handover ?? ""}><option value="">—</option>{handoverOptions.map(option => <option key={option} value={option}><UiText text={option}/></option>)}</select></label>}
        <button type="submit" className="plain-button" disabled={busy}><UiText text="Save note"/></button>
      </form> : <p key={channel}><strong><UiText text={labels[channel]}/></strong>{handover && <> · <UiText text={handover}/></>}{notes[channel] && <><br/>{notes[channel]}</>}</p>;
    })}
    {open && notes && !channels.some(channel => notes[channel] || (channel === "delivery" && notes.handover) || canWriteOrderNote(role,status,channel)) && <p><UiText text="No order notes yet."/></p>}
    {open && message && <p role="status"><UiText text={message}/></p>}
  </details>;
}
