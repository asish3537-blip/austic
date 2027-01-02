"use client";
import {useState} from "react";
import Link from "next/link";
import {useRouter} from "next/navigation";
import QRCode from "qrcode";
import {UiText,useUiLanguage} from "./ui-language";
import {TipSplit} from "./kitchen-tip-customer";
import {tipMoney,tipPaymentLabel,tipPayoutLabel} from "@/lib/kitchen-tip-policy";
import type {PartnerTipView} from "@/lib/kitchen-tips";
import "./kitchen-tip.css";
async function post<T>(body:unknown):Promise<T>{const r=await fetch("/api/kitchen-tips",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),cache:"no-store"});const d=await r.json();if(!r.ok)throw Error(d.error??"Tip could not be reconciled. Check its status before retrying.");return d as T;}
type Destination={vpa:string|null;amountPaise:number;claimed:boolean;held:boolean;mode:string;qr:string|null};
function paise(value:string){const m=value.trim().match(/^(\d{1,8})(?:\.(\d{1,2}))?$/);return m?Number(m[1])*100+Number((m[2]??"").padEnd(2,"0")):0;}
export function KitchenTipCard({row,admin,enabled}:{row:PartnerTipView;admin:boolean;enabled:boolean}){
 const {t}=useUiLanguage(),router=useRouter();
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState(""),[upi,setUpi]=useState(""),[destination,setDestination]=useState<Destination|null>(null),[qr,setQr]=useState(""),[name,setName]=useState(""),[settlement,setSettlement]=useState(""),[funds,setFunds]=useState(""),[reference,setReference]=useState(""),[amount,setAmount]=useState(""),[kind,setKind]=useState<"PAYMENT"|"NO_DEBIT"|"REVERSAL">("PAYMENT");
 const available=row.paymentStatus==="CAPTURED"&&!row.refundRequested&&!row.disputed&&row.refundedPaise===0;
 async function run(action:string,extra:Record<string,unknown>={},confirm?:string){
  if(busy||!enabled||confirm&&!window.confirm(confirm))return;
  setBusy(true);setError("");setMessage("");setDestination(null);setQr("");
  try{
   if(action==="inspect"){const d=await post<Destination>({action,id:row.id,confirmed:true});setDestination(d);if(d.qr)setQr(await QRCode.toDataURL(d.qr,{width:210,margin:2}));if(d.held)setMessage("Do not send funds. Payment is under review.");}
   else{const d=await post<{claimed?:boolean}>({action,id:row.id,confirmed:true,...extra});setMessage(action==="claim_payout"?(d.claimed?"Claimed. Verify the destination again; no money has been sent.":"Payout is under review. Do not send funds."):"Updated");router.refresh();}
  }catch(e){setError(e instanceof Error?e.message:"Tip could not be reconciled. Check its status before retrying.");}finally{setBusy(false);}
 }
 return <article className="pk-tip-card"><header><div><strong>{row.kitchenName}</strong><small>{row.orderNumber}{admin?" · "+row.beneficiaryName:""}</small></div><span className="pk-tip-state"><UiText text={tipPaymentLabel(row)}/></span></header>
  {row.mode==="test"&&<p className="pk-tip-test"><UiText text="Test mode · no real money"/></p>}
  <TipSplit {...row}/>
  <p><UiText text={tipPayoutLabel(row.payoutStatus)}/>{row.maskedVpa?" · "+row.maskedVpa:""}</p>
  {row.refundedPaise>0&&<p><UiText text="Tip refunded"/>: {tipMoney(row.refundedPaise)}</p>}
  {row.receipts.map(r=><p key={r.reference}><UiText text="Bank reference"/> · {r.kind}: {r.reference} · {tipMoney(r.amountPaise)}</p>)}
  {row.paymentStatus!=="PENDING"&&<Link className="button button-small button-quiet" href={"/account/tip-receipt/"+row.id}><UiText text="See tip receipt"/></Link>}
  {!admin&&enabled&&available&&["NONE","REJECTED"].includes(row.payoutStatus)&&<details className="pk-tip-panel"><summary><UiText text="Request UPI payout"/></summary><div className="pk-tip-content"><label className="pk-tip-label"><UiText text="UPI ID"/><input placeholder="name@bank" autoComplete="off" value={upi} maxLength={100} onChange={e=>setUpi(e.target.value)}/></label><p><UiText text="Admin reviews every transfer."/></p><button type="button" className="button pk-tip-primary" disabled={busy||upi.trim().length<5} onClick={()=>run("request_payout",{upi},t("Request UPI payout")+" · "+tipMoney(row.kitchenPaise)+"?")}><UiText text="Request UPI payout"/></button></div></details>}
  {admin&&enabled&&<div className="pk-tip-admin">
   <button type="button" className="button button-quiet button-small" disabled={busy} onClick={()=>run("check_payment")}><UiText text="Check tip status"/></button>
   {row.refundRequested&&["CAPTURED","CREDIT_REQUESTED"].includes(row.paymentStatus)&&<div className="pk-tip-review"><p>Refund request: {row.refundReason}</p><div className="pk-tip-actions"><button className="button button-small" disabled={busy||!["NONE","REQUESTED","REJECTED","NO_DEBIT","REVERSED"].includes(row.payoutStatus)} onClick={()=>row.paymentStatus==="CREDIT_REQUESTED"?run("approve_credit",{},"Approve Paustik Pay purchase credit?"):run("approve_refund",{},"Approve a full refund of this tip to its original payment method?")}>{row.paymentStatus==="CREDIT_REQUESTED"?"Approve wallet credit":"Approve source refund"}</button><button className="button button-quiet button-small" disabled={busy} onClick={()=>run("reject_refund",{},"Decline this tip refund request?")}>Decline refund</button></div></div>}
   {row.paymentStatus==="REFUND_PENDING"&&<button className="button button-quiet button-small" disabled={busy} onClick={()=>run("retry_refund",{},"Retry this same approved refund using its existing reference?")}>Reconcile approved refund</button>}
   {row.payoutStatus==="REQUESTED"&&<div className="pk-tip-review"><p>Verify bank settlement and the recipient&apos;s UPI name. Approval only claims the payout; it never sends funds.</p><div className="pk-tip-actions"><button className="button button-quiet button-small" disabled={busy||!available} onClick={()=>run("inspect",{},"Inspect the encrypted UPI destination for this tip?")}>Inspect destination</button><button className="button button-quiet button-small" disabled={busy} onClick={()=>run("reject_payout",{},"Decline this unclaimed payout? No transfer has been sent.")}>Decline payout</button></div>
   {destination?.vpa&&!destination.held&&<><p className="pk-tip-vpa">{destination.vpa}</p><label className="pk-tip-label">UPI verified recipient name<input value={name} maxLength={80} onChange={e=>setName(e.target.value)}/></label><label className="pk-tip-label">Settled bank reference<input value={settlement} maxLength={35} onChange={e=>setSettlement(e.target.value)}/></label><label className="pk-tip-label">Verified settled funds (₹)<input inputMode="decimal" value={funds} onChange={e=>setFunds(e.target.value)}/></label><button className="button" disabled={busy||name.trim().length<3||settlement.trim().length<12||paise(funds)<row.kitchenPaise} onClick={()=>run("claim_payout",{beneficiaryName:name,settlementReference:settlement,amountPaise:row.kitchenPaise,verifiedFundsPaise:paise(funds)},"I verified the recipient and settled bank funds. Claim this payout exclusively for manual review; no transfer has been sent.")}>Claim payout · {tipMoney(row.kitchenPaise)}</button></>}
   </div>}
   {row.payoutStatus==="CLAIMED"&&<div className="pk-tip-review"><p>{row.claimedByMe?"Claimed by you. Do not send twice. If the payment changed or was refunded, do not transfer. Record the actual bank outcome once.":"This payout is claimed by another administrator. Do not send a transfer."}</p>
   {row.claimedByMe&&<>{!available&&<p role="alert">Tip held or refunded. Do not send funds; record any previously completed bank outcome.</p>}<button type="button" className="button button-quiet button-small" disabled={busy||!available} onClick={()=>run("inspect",{},"Recheck captured payment and UPI destination before manual transfer?")}>Recheck destination</button>
   {destination?.vpa&&!destination.held&&<><p className="pk-tip-vpa">{destination.vpa} · {tipMoney(row.kitchenPaise)}</p>{qr&&
    // eslint-disable-next-line @next/next/no-img-element -- locally generated, exact-amount UPI QR; never present in test mode.
    <img className="pk-tip-qr" src={qr} alt="Exact amount and verified UPI destination" width={210} height={210}/>}</>}
   <label className="pk-tip-label">Actual bank outcome<select value={kind} onChange={e=>setKind(e.target.value as "PAYMENT"|"NO_DEBIT")}><option value="PAYMENT">Payment successfully sent</option><option value="NO_DEBIT">No debit verified; do not retry</option></select></label>
   <label className="pk-tip-label">Bank reference<input maxLength={35} value={reference} onChange={e=>setReference(e.target.value)}/></label><label className="pk-tip-label">Amount reconciled (₹)<input inputMode="decimal" value={amount} onChange={e=>setAmount(e.target.value)}/></label>
   <button className="button" disabled={busy||reference.trim().length<12||paise(amount)!==row.kitchenPaise} onClick={()=>run("bank_receipt",{kind,reference,amountPaise:paise(amount)},"I verified the actual "+(kind==="PAYMENT"?"successful transfer":"no-debit bank outcome")+" and exact intended payout amount. Record this receipt once?")}>{row.mode==="test"?"Record simulated receipt":"Record verified bank receipt"}</button></>}
   </div>}
   {row.payoutStatus==="PAID"&&row.claimedByMe&&<details className="pk-tip-panel"><summary>Record bank reversal</summary><div className="pk-tip-content"><p>Only after bank confirms returned funds. Does not automatically reissue a payout.</p><label className="pk-tip-label">Reversal reference<input value={reference} maxLength={35} onChange={e=>setReference(e.target.value)}/></label><label className="pk-tip-label">Returned amount (₹)<input inputMode="decimal" value={amount} onChange={e=>setAmount(e.target.value)}/></label><button className="button button-small" disabled={busy||reference.trim().length<12||paise(amount)!==row.kitchenPaise} onClick={()=>run("bank_receipt",{kind:"REVERSAL",reference,amountPaise:paise(amount)},"I verified the bank returned this exact payout. Record reversal without sending any money?")}>Record reversal</button></div></details>}
  </div>}
  {error&&<p role="alert" className="pk-tip-error">{t(error)}</p>}{message&&<p role="status">{t(message)}</p>}
 </article>;
}
