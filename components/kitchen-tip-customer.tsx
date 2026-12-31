"use client";
import {useState} from "react";
import Link from "next/link";
import {UiText,useUiLanguage} from "./ui-language";
import {loadCheckout} from "./razorpay-payment";
import {parseTipPaise,splitKitchenTip,tipMoney,tipPaymentLabel} from "@/lib/kitchen-tip-policy";
import type {TipView} from "@/lib/kitchen-tips";
import "./kitchen-tip.css";
type Status={eligible:boolean;enabled:boolean;mode:string;tip:TipView|null};
type CheckoutResult={tip:TipView;checkout:null|{key:string;amount:number;currency:string;providerOrderId:string};awaiting:boolean};
type Callback={razorpay_payment_id:string;razorpay_signature:string};
async function request<T>(body:unknown):Promise<T>{
 const r=await fetch("/api/kitchen-tips",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),cache:"no-store"});const data=await r.json();if(!r.ok)throw Error(data.error??"Tip could not be reconciled. Check its status before retrying.");return data as T;
}
export function TipSplit({grossPaise,kitchenPaise,platformPaise}:{grossPaise:number;kitchenPaise:number;platformPaise:number}){
 return <dl className="pk-tip-split"><div><dt><UiText text="Total tip"/></dt><dd>{tipMoney(grossPaise)}</dd></div><div><dt><UiText text="Mother Kitchen share"/> · 90%</dt><dd>{tipMoney(kitchenPaise)}</dd></div><div><dt><UiText text="Paustik share"/> · 10%</dt><dd>{tipMoney(platformPaise)}</dd></div></dl>;
}
export function CustomerKitchenTip({orderId}:{orderId:string}){
 const {t,language}=useUiLanguage();const [credit,setCredit]=useState(false);const [status,setStatus]=useState<Status|null>(null),[amount,setAmount]=useState("20"),[busy,setBusy]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState(""),[reason,setReason]=useState(""),[refundOpen,setRefundOpen]=useState(false);
 const tip=status?.tip,paise=tip?.grossPaise??parseTipPaise(amount),split=paise===null?null:splitKitchenTip(paise);
 const update=(newTip:TipView)=>setStatus(old=>old?{...old,tip:newTip}:old);
 async function load(){
  if(status||busy)return;setBusy(true);setError("");
  try{const r=await fetch("/api/kitchen-tips?orderId="+encodeURIComponent(orderId),{cache:"no-store"});const d=await r.json();if(!r.ok)throw Error(d.error);setStatus(d);if(d.tip)setAmount((d.tip.grossPaise/100).toFixed(2));}
  catch(e){setError(e instanceof Error?e.message:"Tip could not be reconciled. Check its status before retrying.");}finally{setBusy(false);}
 }
 async function pay(){
  if(paise===null||busy)return;setBusy(true);setMessage("");setError("");
  try{
   await loadCheckout();const d=await request<CheckoutResult>({action:"checkout",orderId,amountPaise:paise});update(d.tip);
   if(!d.checkout){setMessage(d.awaiting?"Tip payment pending":tipPaymentLabel(d.tip));setBusy(false);return;}
   if(!window.Razorpay)throw Error("Tip checkout is currently unavailable.");
   const c=new window.Razorpay({key:d.checkout.key,amount:d.checkout.amount,currency:d.checkout.currency,order_id:d.checkout.providerOrderId,name:"PAUSTIK",description:"Optional Mother Kitchen tip",image:window.location.origin+"/icons/pausstik-app-192.png",theme:{color:"#17553e"},handler:async(result:Callback)=>{
    try{const result2=await request<{tip:TipView}>({action:"confirm",orderId,paymentId:result.razorpay_payment_id,signature:result.razorpay_signature});update(result2.tip);setMessage(tipPaymentLabel(result2.tip));}catch(e){setError(e instanceof Error?e.message:"Tip could not be reconciled. Check its status before retrying.");}finally{setBusy(false);}
   },modal:{ondismiss:()=>{setBusy(false);setMessage("Check tip status");}}});
   c.on("payment.failed",()=>{setBusy(false);setMessage("Check tip status");});c.open();
  }catch(e){setError(e instanceof Error?e.message:"Tip checkout is currently unavailable.");setBusy(false);}
 }
 async function reconcile(){if(busy)return;setBusy(true);setError("");setMessage("");try{const d=await request<{tip:TipView}>({action:"reconcile",orderId});update(d.tip);setMessage(tipPaymentLabel(d.tip));}catch(e){setError(e instanceof Error?e.message:"Tip could not be reconciled. Check its status before retrying.");}finally{setBusy(false);}}
 async function refund(){if(busy||reason.trim().length<3||!window.confirm(t("Request tip refund")+"?"))return;setBusy(true);setError("");try{const d=await request<{tip:TipView}>({action:"request_refund",orderId,reason,...(credit?{credit:"purchase-only-v1"}:{}),confirmed:true});update(d.tip);setRefundOpen(false);setMessage("Tip refund under review");}catch(e){setError(e instanceof Error?e.message:"Tip could not be reconciled. Check its status before retrying.");}finally{setBusy(false);}}
 return <details className="pk-tip-panel" onToggle={e=>{if(e.currentTarget.open)void load();}}>
  <summary>♡ <UiText text="Tip Mother Kitchen"/></summary>
  <div className="pk-tip-content">
   {busy&&!status&&<p role="status"><UiText text="Processing…"/></p>}
   {error&&<p className="pk-tip-error" role="alert">{t(error)}</p>}
   {!status&&!busy&&<button type="button" className="button button-quiet button-small" onClick={load}><UiText text="Check tip status"/></button>}
   {status&&<>{status.mode==="test"&&<p className="pk-tip-test"><UiText text="Test mode · no real money"/></p>}
    <p><UiText text="Tip payment is separate from your meal bill."/></p>
    {tip&&<p className="pk-tip-state" role="status"><UiText text={tipPaymentLabel(tip)}/></p>}
    {!tip&&status.enabled&&status.eligible&&<><div className="pk-tip-amounts">{["10","20","50"].map(x=><button key={x} type="button" aria-pressed={amount===x} disabled={busy} onClick={()=>setAmount(x)}>{tipMoney(Number(x)*100)}</button>)}</div><label className="pk-tip-label"><UiText text="Tip amount (₹)"/><input inputMode="decimal" value={amount} onChange={e=>setAmount(e.target.value)} disabled={busy} maxLength={6}/></label></>}
    {(!tip&&!status.enabled||!tip&&!status.eligible)&&<p><UiText text="Tip checkout is currently unavailable."/></p>}
    {split&&(tip||status.enabled&&status.eligible)&&<TipSplit {...split}/>}
    {(!tip||tip.paymentStatus==="PENDING")&&status.eligible&&status.enabled&&<button type="button" className="button pk-tip-primary" onClick={pay} disabled={busy||paise===null}><UiText text={busy?"Processing…":"Pay tip securely"}/></button>}
    {tip&&<div className="pk-tip-actions"><button type="button" className="button button-quiet button-small" disabled={busy} onClick={reconcile}><UiText text="Check tip status"/></button>{tip.paymentStatus!=="PENDING"&&<Link className="button button-quiet button-small" href={"/account/tip-receipt/"+tip.id}><UiText text="See tip receipt"/></Link>}</div>}
    {tip?.paymentStatus==="CAPTURED"&&!tip.refundRequested&&!tip.disputed&&["NONE","REQUESTED","REJECTED","NO_DEBIT","REVERSED"].includes(tip.payoutStatus)&&<><button type="button" className="button button-quiet button-small" onClick={()=>setRefundOpen(!refundOpen)} disabled={busy}><UiText text="Request tip refund"/></button>{refundOpen&&<>{process.env.NEXT_PUBLIC_PAUSTIK_PAY_CREDIT==="true"&&<label><input type="checkbox" checked={credit} disabled={busy} onChange={e=>setCredit(e.target.checked)}/>{language==="hi"?"टिप रिफंड केवल अगली खरीद के लिए Paustik Pay में दें।":language==="or"?"ଟିପ୍ ଫେରସ୍ତ କେବଳ ପରବର୍ତ୍ତୀ କିଣା ପାଇଁ Paustik Pay ରେ ଦିଅନ୍ତୁ।":"Refund this tip to Paustik Pay for future purchases only."}</label>}<label className="pk-tip-label"><UiText text="Refund reason"/><textarea maxLength={240} value={reason} onChange={e=>setReason(e.target.value)}/></label><button type="button" className="button button-small" disabled={busy||reason.trim().length<3} onClick={refund}><UiText text="Request tip refund"/></button></>}</>}
    {message&&<p role="status">{t(message)}</p>}
   </>}
  </div>
 </details>;
}
