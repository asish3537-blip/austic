"use client";
import { useCallback,useEffect,useRef,useState } from "react";
import { UiText } from "@/components/ui-language";
import { loadCheckout } from "@/components/razorpay-payment";
import { formatPaise,parseInr } from "@/lib/positive-pay-rules";
const customerUrl="/api/customer/positive-pay",partnerUrl="/api/partner/positive-pay",adminUrl="/api/admin/positive-pay";
async function api<T>(path:string,body?:unknown):Promise<T>{
  const r=await fetch(path,body===undefined?{cache:"no-store"}:{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
  const data=await r.json();
  if(!r.ok)throw Error(data.error||"Request not confirmed.");
  return data as T;
}
type Topup={id:string,amountPaise:number,paid:boolean,refundStatus:string|null,createdAt:string};
type Wallet={enabled:boolean,gatewayReady?:boolean,availablePaise:number,points:number,topups:Topup[]};
type CheckoutData={id:string,paid:boolean,key:string,amount:number,providerOrderId:string,currency:string};
function errorText(e:unknown){return e instanceof Error?e.message:"Request not confirmed.";}
export function PositivePayWallet(){
  const [wallet,setWallet]=useState<Wallet|null>(null),[amount,setAmount]=useState("100"),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
  const requestId=useRef<string|null>(null);
  const refresh=useCallback(async()=>{setWallet(await api<Wallet>(customerUrl));},[]);
  useEffect(()=>{let active=true;const load=()=>void api<Wallet>(customerUrl).then(d=>{if(active)setWallet(d);}).catch(()=>{});load();const timer=setInterval(load,15000);return()=>{active=false;clearInterval(timer);};},[]);
  let amountPaise=0;try{amountPaise=parseInr(amount);}catch{}
  async function add(){
    setBusy(true);setMessage("");requestId.current??=crypto.randomUUID();
    try{
      await loadCheckout();
      const c=await api<CheckoutData>(customerUrl,{action:"create",requestId:requestId.current,amountPaise});
      if(c.paid){requestId.current=null;await refresh();setBusy(false);return;}
      if(!window.Razorpay||!/^rzp_test_[A-Za-z0-9]+$/.test(c.key)||c.currency!=="INR"||c.amount!==amountPaise||!/^order_[A-Za-z0-9]+$/.test(c.providerOrderId))throw Error("Test checkout not confirmed.");
      const checkout=new window.Razorpay({key:c.key,amount:c.amount,currency:"INR",order_id:c.providerOrderId,name:"Positive Pay · Paustik Test",description:"Test top-up only",theme:{color:"#245a43"},
        handler:async(result:{razorpay_payment_id:string,razorpay_signature:string})=>{
          try{const d=await api<{paid:boolean}>(customerUrl,{action:"confirm",id:c.id,paymentId:result.razorpay_payment_id,signature:result.razorpay_signature});
            if(d.paid){requestId.current=null;setMessage("Test payment confirmed.");}else setMessage("Test payment confirmation is pending.");
          }catch(e){setMessage(errorText(e));}finally{await refresh().catch(()=>{});setBusy(false);}
        },
        modal:{ondismiss:()=>{setBusy(false);setMessage("Check Test payment before retrying.");void refresh().catch(()=>{});}}});
      checkout.on("payment.failed",()=>{setBusy(false);setMessage("Check Test payment before retrying.");void refresh().catch(()=>{});});
      checkout.open();
    }catch(e){setBusy(false);setMessage(errorText(e));}
  }
  async function action(id:string,operation:"refund"|"reconcile"){
    if(operation==="refund"&&!window.confirm("Refund this unused Test top-up to its original payment source?"))return;
    setBusy(true);setMessage("");
    try{await api(customerUrl,{action:operation,id});await refresh();}catch(e){setMessage(errorText(e));}finally{setBusy(false);}
  }
  if(!wallet?.enabled)return null;
  return <section className="customer-wallet" aria-label="Positive Pay"><h2>Positive Pay</h2><p><UiText text="Isolated Test funds only. Not available for live checkout."/></p><div className="income-cards"><article><span><UiText text="Wallet cash"/></span><strong>{formatPaise(wallet.availablePaise)}</strong></article><article><span><UiText text="Reward points"/></span><strong>{wallet.points}</strong><small><UiText text="100 points = ₹1 of delivery fee. Checkout redemption is not yet enabled."/></small></article></div>
    <div className="pilot-wallet-topup"><label><UiText text="Amount · ₹"/><input value={amount} inputMode="decimal" disabled={busy} onChange={e=>{setAmount(e.target.value);requestId.current=null;}}/></label><button className="button button-small" disabled={busy||!wallet.gatewayReady||amountPaise<100||amountPaise>50000} onClick={add}><UiText text="Add Test money"/></button><button className="plain-button" disabled={busy} onClick={()=>void refresh().catch(e=>setMessage(errorText(e)))}><UiText text="Refresh balance"/></button></div>
    {!wallet.gatewayReady&&<p><UiText text="Razorpay Test setup is required."/></p>}{message&&<p role="status"><UiText text={message}/></p>}
    <h3><UiText text="Top-up history"/></h3>{!wallet.topups.length&&<p><UiText text="No Test top-ups yet."/></p>}
    <ul>{wallet.topups.map(row=><li key={row.id}><span>{formatPaise(row.amountPaise)} · <UiText text={row.refundStatus??(row.paid?"CAPTURED":"PENDING")}/><small>{new Date(row.createdAt).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})}</small></span>{!row.paid?<button className="plain-button" disabled={busy} onClick={()=>action(row.id,"reconcile")}><UiText text="Check Test payment"/></button>:(!row.refundStatus||row.refundStatus==="PENDING")?<button className="plain-button" disabled={busy} onClick={()=>action(row.id,"refund")}><UiText text={row.refundStatus?"Check Test refund":"Refund unused Test top-up"}/></button>:null}</li>)}</ul>
  </section>;
}
type Withdrawal={enabled:boolean,simulated:boolean,minimumPaise:number|null,availablePaise:number,pendingPaise:number,shortfallPaise:number|null,feePaise:number,legacyReviewRequired:boolean,history:{id:string,amountPaise:number,status:string,destination:string,at:string}[]};
export function PositivePayWithdrawal(){
  const [data,setData]=useState<Withdrawal|null>(null),[amount,setAmount]=useState(""),[kind,setKind]=useState<"BANK"|"UPI">("BANK"),[review,setReview]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
  const requestId=useRef<string|null>(null);
  const refresh=useCallback(async()=>setData(await api<Withdrawal>(partnerUrl)),[]);
  useEffect(()=>{let active=true;void api<Withdrawal>(partnerUrl).then(d=>{if(active)setData(d);}).catch(()=>{});return()=>{active=false;};},[]);
  const reset=()=>{setReview(false);requestId.current=null;};let value=0;try{value=parseInr(amount);}catch{}
  async function confirm(){setBusy(true);setMessage("");requestId.current??=crypto.randomUUID();try{setData(await api<Withdrawal>(partnerUrl,{amountPaise:value,requestId:requestId.current,destination:kind,confirmSimulation:true}));setAmount("");reset();setMessage("Test withdrawal reserved. No bank transfer was sent.");}catch(e){setMessage(errorText(e));}finally{setBusy(false);}}
  if(!data?.simulated)return null;
  return <section className="partner-income-panel"><h2><UiText text="Withdraw money"/></h2><p><UiText text="Simulation only. Do not enter real bank or UPI details."/></p><div className="income-cards"><article><span><UiText text="Available for payout"/></span><strong>{formatPaise(data.availablePaise)}</strong></article><article><span><UiText text="Pending earnings"/></span><strong>{formatPaise(data.pendingPaise)}</strong></article></div>
  <p>{data.minimumPaise===null?<UiText text="Minimum withdrawal is not configured."/>:<><UiText text="Minimum withdrawal"/>: {formatPaise(data.minimumPaise)}</>}{!!data.shortfallPaise&&<> · <UiText text="Still needed"/>: {formatPaise(data.shortfallPaise)}</>}</p>{data.legacyReviewRequired&&<p><UiText text="Existing payout records need review."/></p>}
  <div className="income-calculator"><label><UiText text="Test destination"/><select value={kind} disabled={busy} onChange={e=>{setKind(e.target.value as "BANK"|"UPI");reset();}}><option value="BANK">Test bank •••• 1234</option><option value="UPI">Test UPI ••••@example</option></select></label><label><UiText text="Amount · ₹"/><input value={amount} inputMode="decimal" disabled={busy} onChange={e=>{setAmount(e.target.value);reset();}}/></label></div><button className="button button-small" disabled={busy||!data.enabled||data.minimumPaise===null||value<data.minimumPaise||value+data.feePaise>data.availablePaise} onClick={()=>setReview(true)}><UiText text="Review withdrawal"/></button>
  {review&&<div className="income-details"><p><UiText text="Test destination"/>: {kind==="BANK"?"Test bank •••• 1234":"Test UPI ••••@example"}</p><p><UiText text="Transfer amount"/>: {formatPaise(value)} · <UiText text="Fee"/>: {formatPaise(data.feePaise)}</p><button className="button button-small" disabled={busy} onClick={confirm}><UiText text="Confirm simulated withdrawal"/></button><button className="plain-button" disabled={busy} onClick={()=>setReview(false)}><UiText text="Cancel"/></button></div>}{message&&<p role="status"><UiText text={message}/></p>}
  <button className="plain-button" disabled={busy} onClick={()=>void refresh().catch(e=>setMessage(errorText(e)))}><UiText text="Refresh balance"/></button>
  <h3><UiText text="Withdrawal history"/></h3>{!data.history.length&&<p><UiText text="No Test withdrawals yet."/></p>}<ul>{data.history.map(p=><li key={p.id}><span>{p.destination} · <UiText text={p.status}/><small>{new Date(p.at).toLocaleDateString("en-IN",{timeZone:"Asia/Kolkata"})}</small></span><b>{formatPaise(p.amountPaise)}</b></li>)}</ul></section>;
}
type Policy={motherMinimumPaise:number|null,riderMinimumPaise:number|null,pointsPerRupee:number|null};
type AdminView={enabled:boolean,policy:Policy|null,payouts:{id:string,amountPaise:number,status:string}[]};
export function PositivePayAdmin(){
  const [data,setData]=useState<AdminView|null>(null),[mother,setMother]=useState(""),[rider,setRider]=useState(""),[points,setPoints]=useState(""),[message,setMessage]=useState(""),[busy,setBusy]=useState(false);
  const refresh=useCallback(async()=>{const d=await api<AdminView>(adminUrl);setData(d);if(d.policy){setMother(d.policy.motherMinimumPaise===null?"":String(d.policy.motherMinimumPaise/100));setRider(d.policy.riderMinimumPaise===null?"":String(d.policy.riderMinimumPaise/100));setPoints(d.policy.pointsPerRupee===null?"":String(d.policy.pointsPerRupee));}},[]);
  useEffect(()=>{let active=true;void api<AdminView>(adminUrl).then(d=>{if(!active)return;setData(d);if(d.policy){setMother(d.policy.motherMinimumPaise===null?"":String(d.policy.motherMinimumPaise/100));setRider(d.policy.riderMinimumPaise===null?"":String(d.policy.riderMinimumPaise/100));setPoints(d.policy.pointsPerRupee===null?"":String(d.policy.pointsPerRupee));}}).catch(()=>{});return()=>{active=false;};},[]);
  async function save(body:unknown){setBusy(true);setMessage("");try{await api(adminUrl,body);await refresh();setMessage("Test settings saved.");}catch(e){setMessage(errorText(e));}finally{setBusy(false);}}
  if(!data?.enabled)return null;
  return <section className="console-card"><h2>Positive Pay · Test configuration</h2><p>Live withdrawals are disabled. Leave a minimum blank to keep withdrawals disabled. The test earning rate applies to eligible completed Test-paid orders; redemption is not yet enabled.</p><div className="income-calculator"><label>Mother minimum · ₹<input inputMode="decimal" value={mother} onChange={e=>setMother(e.target.value)}/></label><label>Rider minimum · ₹<input inputMode="decimal" value={rider} onChange={e=>setRider(e.target.value)}/></label><label>Points per ₹<input inputMode="numeric" value={points} onChange={e=>setPoints(e.target.value)}/></label></div>
  <button className="button button-small" disabled={busy} onClick={()=>{try{void save({action:"policy",motherMinimumPaise:mother===""?null:parseInr(mother),riderMinimumPaise:rider===""?null:parseInr(rider),pointsPerRupee:points===""?null:Number(points)});}catch(e){setMessage(errorText(e));}}}>Save Test settings</button>{message&&<p role="status">{message}</p>}
  <h3>Simulated payout events</h3><p>No bank or UPI transfer is performed. Use these events to verify release and reversal.</p><ul>{data.payouts.map(p=><li key={p.id}>{p.id.slice(0,8)} · {formatPaise(p.amountPaise)} · {p.status} {p.status==="PROCESSING"?<><button disabled={busy} onClick={()=>save({action:"resolve",id:p.id,status:"PAID"})}>Mark simulated paid</button> <button disabled={busy} onClick={()=>save({action:"resolve",id:p.id,status:"FAILED"})}>Simulate failure</button></>:p.status==="PAID"?<button disabled={busy} onClick={()=>save({action:"resolve",id:p.id,status:"REVERSED"})}>Simulate reversal</button>:null}</li>)}</ul></section>;
}
