"use client";
import {SlideAction} from "./slide-action";
import {useRef,useState} from "react";
import {UiText} from "./ui-language";

const reasons = [
  ["PAYMENT_PENDING","Payment not received"],
  ["KITCHEN_ISSUE","Kitchen issue"],
  ["EMERGENCY","Emergency"],
  ["INGREDIENTS","Ingredients unavailable"],
  ["OTHER","Other reason"],
] as const;

export function CancellationForm({orderNumber, kitchen=false, busy, onClose, onConfirm, description, title = "Cancel order", customerRefund=false,walletRefund=false}:{
  orderNumber?:string; kitchen?:boolean; busy:boolean; onClose:()=>void;
  onConfirm:(reason:string,note:string,refund:"source"|"wallet")=>void; description:string; title?:string; customerRefund?:boolean;walletRefund?:boolean;
}) {
  const form=useRef<HTMLFormElement>(null);
  const [reason,setReason]=useState("");
  const [note,setNote]=useState("");
  return <form ref={form} className="order-cancellation-form" onSubmit={event=>{
    event.preventDefault();
    if(!busy)onConfirm(reason,note.trim(),walletRefund?"wallet":"source");
  }}>
    <h3><UiText text={title}/>{orderNumber&&" · "+orderNumber}</h3>
    <p><UiText text={description}/></p>
    {customerRefund&&!walletRefund&&<div><strong><UiText text="Original payment method"/></strong><p><UiText text="Wallet payments return to your wallet. UPI, bank and card payments return to the original payment method."/></p><small><UiText text="Provider refunds may take several working days."/></small></div>}
    {customerRefund&&<label><UiText text="Cancellation reason"/>
      <select required value={reason} disabled={busy} onChange={event=>setReason(event.target.value)}>
        <option value=""><UiText text="Select reason"/></option>
        <option value="PLANS_CHANGED"><UiText text="Plans changed"/></option>
        <option value="ORDER_MISTAKE"><UiText text="Ordered by mistake"/></option>
        <option value="UNAVAILABLE"><UiText text="Unavailable for delivery"/></option>
        <option value="OTHER"><UiText text="Other reason"/></option>
      </select>
    </label>}
    {kitchen&&<>
      <label><UiText text="Cancellation reason"/>
        <select required value={reason} disabled={busy} onChange={event=>setReason(event.target.value)}>
          <option value=""><UiText text="Select reason"/></option>
          {reasons.map(([value,label])=><option key={value} value={value}><UiText text={label}/></option>)}
        </select>
      </label>
      <label><UiText text={reason==="OTHER"?"Details (required)":"Details (optional)"}/>
        <textarea rows={3} maxLength={200} minLength={reason==="OTHER"?10:undefined} required={reason==="OTHER"} value={note} disabled={busy} onChange={event=>setNote(event.target.value)}/>
      </label>
    </>}
    <div className="order-cancellation-actions">
      <button type="button" onClick={onClose} disabled={busy}><UiText text="Keep order"/></button>
      <SlideAction label={busy?"Cancelling…":"Confirm cancellation"} reverse disabled={busy} onConfirm={()=>form.current?.requestSubmit()}/>
    </div>
  </form>;
}
