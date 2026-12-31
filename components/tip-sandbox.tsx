"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
import {loadCheckout} from "@/components/razorpay-payment";
import {PayoutDestinations} from "@/components/payout-destinations";
type Tip={id:string;status:string;amountPaise:number;riderNetPaise:number;platformSharePaise:number;testFeePaise?:number|null;testTaxPaise?:number|null;withdrawal?:{status:string;simulatedReceipt:string|null}};
type Delivery={id:string;kind:"MEAL"|"ASAP";label:string};
const money=(p:number)=>"₹"+(p/100).toFixed(2);
const reasons={ROAD_CONDITION:"Road condition",EXTRA_DISTANCE:"Extra distance",CORRECTED_LOCATION:"Corrected location",OTHER:"Other"};
export function TipSandbox({role,limit,deliveries,tips,manualEnabled}:{role:string;limit:number;deliveries:Delivery[];tips:Tip[];manualEnabled:boolean}){
 const router=useRouter();
 const [selected,setSelected]=useState(deliveries[0]?.id??""),[amount,setAmount]=useState("10"),[reason,setReason]=useState("ROAD_CONDITION"),[message,setMessage]=useState(""),[busy,setBusy]=useState(false),[rows,setRows]=useState<Tip[]>([]),[requested,setRequested]=useState<{amountPaise:number;reason:string}|null>(null);
 const [destinationId,setDestinationId]=useState("");
 const target=deliveries.find(d=>d.id===selected),paise=Math.round(Number(amount)*100);
 async function post(path:string,data:object){const r=await fetch(path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data),cache:"no-store"});const d=await r.json();if(!r.ok)throw Error(d.error??d.message??"Request failed.");return d;}
 async function status(action="status",other={}){if(!target)return;const d=await post("/api/rider-tips",{deliveryKind:target.kind,deliveryId:target.id,action,...other});setRows(d.payments);setRequested(d.request);}
 async function run(action:string){
  if(!target)return;
  setBusy(true);setMessage("");let checkoutOpen=false;
  try{
   if(action==="credit_request"){
    if(!window.confirm("Request a full sandbox tip refund as Paustik Pay purchase credit?"))return;
    await post("/api/rider-tips",{deliveryKind:target.kind,deliveryId:target.id,action,confirmed:true});
    await status();
   }else if(action==="status"||action==="reconcile"){await status(action);setMessage("Status refreshed.");}
   else if(action==="request"){await post("/api/rider-tips",{deliveryKind:target.kind,deliveryId:target.id,action,amountPaise:paise,reason});await status();setMessage("Optional request saved.");}
   else{
    if(!window.confirm("Open a test-mode payment for "+money(paise)+"? No real charge."))return;
    const d=await post("/api/rider-tips",{deliveryKind:target.kind,deliveryId:target.id,action:"pay",amountPaise:paise,confirmed:true});
    if(!d.key.startsWith("rzp_test_")||d.amount!==paise)throw Error("Test checkout not verified.");
    await loadCheckout();if(!window.Razorpay)throw Error("Checkout unavailable.");
    const checkout=new window.Razorpay({key:d.key,amount:d.amount,currency:"INR",order_id:d.orderId,name:"Paustik · test rider tip",description:"Sandbox only — no real money",handler:async(result:{razorpay_payment_id:string;razorpay_signature:string})=>{try{await status("confirm",{paymentId:result.razorpay_payment_id,signature:result.razorpay_signature});setMessage("Verified test capture; funds held for finance.");}catch(e){setMessage(e instanceof Error?e.message:"Check status.");}finally{setBusy(false);}},modal:{ondismiss:()=>{setBusy(false);setMessage("Check payment status before retrying.");}}});
    checkout.on("payment.failed",()=>{setBusy(false);setMessage("Test payment failed. Reconcile before retry.");});checkout.open();checkoutOpen=true;return;
   }
  }catch(e){setMessage(e instanceof Error?e.message:"Request failed.");}
  finally{if(!checkoutOpen)setBusy(false);}
 }
 async function withdrawTip(id:string,action:string){
  if(!window.confirm("Simulated settlement or withdrawal only. No bank transfer will occur. Continue?"))return;
  setBusy(true);try{const d=await post("/api/rider-tip-withdrawal",{id,action,confirmed:true,...(action==="request"?{destinationId}:{})});setMessage("Test only: "+d.status+(d.receipt?" · "+d.receipt:""));if(role==="ADMIN")router.refresh();else await status();}catch(e){setMessage(e instanceof Error?e.message:"Review required.");}finally{setBusy(false);}
 }
 async function refund(id:string,action:string){if(!window.confirm("Confirm sandbox-only "+action+"?"))return;setBusy(true);try{const d=await post("/api/admin/rider-tip-refund",{id,action,confirmed:true});setMessage(d.status);router.refresh();}catch(e){setMessage(e instanceof Error?e.message:"Reconciliation required.");}finally{setBusy(false);}}
 return <section className="market-card" style={{display:"grid",gap:12,maxWidth:600,margin:"1rem auto",padding:16}}>
 {role==="ADMIN"?tips.length?tips.map(t=><div key={t.id} style={{display:"grid",gap:8,borderBottom:"1px solid currentColor",paddingBottom:12}}><strong>{t.id.slice(0,8)} · {money(t.amountPaise)} · {t.status}</strong><small>Rider {money(t.riderNetPaise)} · Paustik {money(t.platformSharePaise)}</small>{t.status==="CREDIT_REQUESTED"&&<><button disabled={busy} onClick={()=>void refund(t.id,"approve_credit")}>Approve test wallet credit</button><button disabled={busy} onClick={()=>void refund(t.id,"reject_credit")}>Decline credit request</button></>}{t.status==="CAPTURED_HELD"&&<><button className="button" disabled={busy} onClick={()=>void refund(t.id,"request")}>Request full test refund</button>{manualEnabled&&<button className="button button-light" disabled={busy} onClick={()=>void withdrawTip(t.id,"settle")}>Verify capture / simulate settlement</button>}</>}
 {t.testFeePaise!=null&&<small>Provider-reported test fee {money(t.testFeePaise)} (tax {money(t.testTaxPaise??0)})</small>}
 {t.withdrawal&&<small>Test withdrawal {t.withdrawal.status} {t.withdrawal.simulatedReceipt??""}</small>}
 {manualEnabled&&t.status==="WITHDRAWAL_RESERVED_TEST"&&t.withdrawal?.status==="REQUESTED"&&<><button className="button" disabled={busy} onClick={()=>void withdrawTip(t.id,"claim")}>Claim test withdrawal</button><button className="button button-light" disabled={busy} onClick={()=>void withdrawTip(t.id,"reject")}>Reject test withdrawal</button></>}
 {manualEnabled&&t.status==="WITHDRAWAL_RESERVED_TEST"&&t.withdrawal?.status==="CLAIMED"&&<button className="button" disabled={busy} onClick={()=>void withdrawTip(t.id,"paid")}>Record simulated receipt (no transfer)</button>}
 {manualEnabled&&t.status==="WITHDRAWN_TEST"&&<button className="button button-light" disabled={busy} onClick={()=>void withdrawTip(t.id,"reverse")}>Simulate reversal</button>}{["REFUND_REVIEW","REFUND_PENDING"].includes(t.status)&&<button className="button" disabled={busy} onClick={()=>void refund(t.id,"reconcile")}>Reconcile test refund</button>}</div>):<p>No test tips.</p>:deliveries.length?<><label>Delivered order<select value={selected} onChange={e=>{setSelected(e.target.value);setRows([]);setRequested(null);setMessage("");}}>{deliveries.map(d=><option key={d.id} value={d.id}>{d.label}</option>)}</select></label><button className="button" disabled={busy} onClick={()=>void run("status")}>Check tip status</button>{requested&&<p>Optional request: {money(requested.amountPaise)} · {reasons[requested.reason as keyof typeof reasons]??"Other"}</p>}{rows.map(r=><div key={r.id}><p>{money(r.amountPaise)} · {r.status} · Rider {money(r.riderNetPaise)} / Paustik {money(r.platformSharePaise)}</p>{role==="CUSTOMER"&&r.status==="CAPTURED_HELD"&&process.env.NEXT_PUBLIC_PAUSTIK_PAY_CREDIT==="true"&&<button disabled={busy} onClick={()=>void run("credit_request")}>Request Paustik Pay credit</button>}{role==="DELIVERY_AGENT"&&manualEnabled&&r.status==="SETTLED_TEST"&&<button className="button" disabled={busy||!destinationId} onClick={()=>void withdrawTip(r.id,"request")}>Request simulated withdrawal</button>}</div>)}{role==="DELIVERY_AGENT"&&manualEnabled&&<><p>Use a fictitious UPI destination only. No money will be transferred.</p><PayoutDestinations selected={destinationId} onSelect={setDestinationId}/></>}<label>Tip amount (₹)<input min="1" max={limit/100} step="0.01" type="number" value={amount} onChange={e=>setAmount(e.target.value)}/></label>{role==="DELIVERY_AGENT"?<><label>Reason<select value={reason} onChange={e=>setReason(e.target.value)}>{Object.entries(reasons).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select></label><button className="button" disabled={busy||!Number.isSafeInteger(paise)||paise<100||paise>limit} onClick={()=>void run("request")}>Request optional tip</button></>:<><button className="button" disabled={busy||!Number.isSafeInteger(paise)||paise<100||paise>limit} onClick={()=>void run("pay")}>Pay test tip</button><button className="button" disabled={busy} onClick={()=>void run("reconcile")}>Reconcile payment</button></>}</>:<p>No eligible delivered orders.</p>}{message&&<p role="status">{message}</p>}</section>;
}
