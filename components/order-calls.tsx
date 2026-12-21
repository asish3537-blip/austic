"use client";
import { useEffect, useState } from "react";
import { UiText } from "@/components/ui-language";
import { activeOrder, deliveryPhone } from "@/lib/order-calling";
import { OrderNotes } from "./order-notes";

type Contact = { label: string; phone?: string; id?: string; incoming?: string; outgoing?: string };

export function OrderCalls({orderId,status,role="CUSTOMER",practice}:{orderId:string;status:string;role?:string;practice?:{contacts:{label:string;phone:string}[];preview:(label:string)=>void}}) {
  const [open,setOpen] = useState(false);
  const [contacts,setContacts] = useState<Contact[] | null>(null);
  const [revision,setRevision] = useState(0);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState(false);
  const endpoint = "/api/orders/"+encodeURIComponent(orderId)+"/contacts";
  async function update(action: "request" | "approve" | "revoke", id: string) {
    setBusy(true);
    setError(false);
    if (action === "revoke") setContacts(null);
    try {
      const response = await fetch(endpoint, { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({action,id}) });
      if (!response.ok) setError(true);
    } catch { setError(true); }
    finally { setBusy(false); setRevision(value => value + 1); }
  }
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const close = () => {setOpen(false); setContacts(null);};
    const timer = window.setTimeout(close,60000);
    const hide = () => {if (document.hidden) close();};
    document.addEventListener("visibilitychange",hide);
    const load = () => { if (!practice) void fetch(endpoint,{cache:"no-store",signal:controller.signal})
      .then(async response => response.ok ? (await response.json()).contacts : [])
      .then(list => {if (!controller.signal.aborted) setContacts(Array.isArray(list) ? list : []);})
      .catch(() => {if (!controller.signal.aborted) setContacts([]);}); };
    load();
    const refresh = window.setInterval(load, 5000);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
      window.clearInterval(refresh);
      document.removeEventListener("visibilitychange",hide);
    };
  },[open,endpoint,status,practice,revision]);
  if (!activeOrder(status)) return !practice && (status === "ORDER_PLACED" || status === "DELIVERED" && role === "CUSTOMER") ? <OrderNotes orderId={orderId} status={status} role={role}/> : null;
  const list: Contact[] | null = practice?.contacts ?? contacts;
  return <div className="order-call-controls" style={{display:"grid",gap:6,justifyItems:"start",marginBlock:6}}>
    {!practice && <OrderNotes orderId={orderId} status={status} role={role}/>}
    <button type="button" className="text-link order-contact-toggle" aria-expanded={open} onClick={()=>{setContacts(null);setOpen(!open);}}>
      <UiText text="Delivery contacts"/> {open ? "▴" : "▾"}
    </button>
    {open && <div className="order-contact-panel" aria-live="polite" style={{display:"grid",gap:4}}>
      {error && <p role="alert"><UiText text="Could not update contact access. Try again."/></p>}
      {list === null ? "…" : list.map(({label,phone,id,incoming,outgoing}) => <div key={label}>
        {phone && deliveryPhone(phone) === phone ? <a className="text-link" href={practice ? "#call-preview" : "tel:"+phone}
          onClick={practice ? e => { e.preventDefault(); practice.preview(label); } : undefined}
          style={{display:"flex",alignItems:"center",flexWrap:"wrap",gap:8,minHeight:44}}>
          <span aria-hidden="true">☎</span><UiText text={label}/>
        </a> : id && (outgoing === "requested" ? <p><UiText text="Waiting for contact approval"/> · <UiText text={label}/></p> : outgoing !== "revoked" && <button type="button" className="text-link" disabled={busy} onClick={()=>void update("request",id)}><span aria-hidden="true">☎ </span><UiText text={label}/></button>)}
        {id && incoming === "requested" && <button type="button" className="text-link" disabled={busy} onClick={()=>void update("approve",id)}><UiText text="Allow this person to call"/> · <UiText text={label}/></button>}
        {id && (incoming === "approved" || incoming === "requested") && <button type="button" className="text-link" disabled={busy} onClick={()=>void update("revoke",id)}><UiText text="Decline or revoke access"/> · <UiText text={label}/></button>}
      </div>)}
      <a href="/help" className="text-link"><UiText text="Get help"/></a>
    </div>}
  </div>;
}
