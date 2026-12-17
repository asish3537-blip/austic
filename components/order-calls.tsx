"use client";
import { useEffect, useState } from "react";
import { UiText } from "@/components/ui-language";
import { activeOrder, deliveryPhone } from "@/lib/order-calling";

type Contact = { label: string; phone: string };

export function OrderCalls({orderId,status,practice}:{orderId:string;status:string;practice?:{contacts:Contact[];preview:(label:string)=>void}}) {
  const [open,setOpen] = useState(false);
  const [contacts,setContacts] = useState<Contact[] | null>(null);
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const close = () => {setOpen(false); setContacts(null);};
    const timer = window.setTimeout(close,60000);
    const hide = () => {if (document.hidden) close();};
    document.addEventListener("visibilitychange",hide);
    if (!practice) fetch("/api/orders/"+encodeURIComponent(orderId)+"/contacts",{cache:"no-store",signal:controller.signal})
      .then(async response => response.ok ? (await response.json()).contacts : [])
      .then(list => {if (!controller.signal.aborted) setContacts(Array.isArray(list) ? list : []);})
      .catch(() => {if (!controller.signal.aborted) setContacts([]);});
    return () => {
      controller.abort();
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange",hide);
    };
  },[open,orderId,status,practice]);
  if (!activeOrder(status)) return null;
  const list = practice?.contacts ?? contacts;
  return <div style={{display:"grid",gap:6,justifyItems:"start",marginBlock:6}}>
    <button type="button" className="text-link" aria-expanded={open} onClick={()=>{setContacts(null);setOpen(!open);}}>
      <UiText text="Delivery contacts"/> {open ? "▴" : "▾"}
    </button>
    {open && <div aria-live="polite" style={{display:"grid",gap:4}}>
      {list === null ? "…" : list.length ? list.map(({label,phone}) =>
        deliveryPhone(phone) === phone && <a className="text-link" key={label} href={practice ? "#call-preview" : "tel:"+phone}
          onClick={practice ? e => { e.preventDefault(); practice.preview(label); } : undefined}
          style={{display:"flex",alignItems:"center",flexWrap:"wrap",gap:8,minHeight:44}}>
          <UiText text={label}/> <bdi>{practice ? "•••• "+phone.slice(-4) : phone}</bdi>
        </a>) : <a href="/help" className="text-link"><UiText text="No contact available · Get help"/></a>}
    </div>}
  </div>;
}
