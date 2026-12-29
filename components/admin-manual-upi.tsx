"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
import QRCode from "qrcode";
export function AdminManualUpi({id,status,amount}:{id:string;status:string;amount:number}){
 const router=useRouter(),[message,setMessage]=useState(""),[vpa,setVpa]=useState(""),[qr,setQr]=useState(""),[statement,setStatement]=useState<{number:string;date:string;net:number}[]>([]),[name,setName]=useState(""),[settlement,setSettlement]=useState(""),[funds,setFunds]=useState(""),[reference,setReference]=useState(""),[busy,setBusy]=useState(false);
 async function action(kind:string){
  if(!window.confirm(kind==="paid"?"Confirm actual bank debit, recipient, exact amount and unique UTR. This records a receipt, not a payment.":kind==="claim"?"Confirm beneficiary ownership and available settled bank funds. Claim does not pay.":kind==="reverse"||kind==="no-debit"?"Confirm bank evidence of reversal or no debit. Never release an uncertain transfer.":"Confirm review. No transfer will be submitted."))return;
  setBusy(true);setMessage("");
  try{
   const body={id,action:kind,confirmed:true,...(kind==="claim"?{beneficiaryName:name,settlementReference:settlement,amountPaise:Math.round(amount*100),verifiedFundsPaise:Math.round(Number(funds)*100)}:["paid","reverse","no-debit"].includes(kind)?{reference,amountPaise:Math.round(amount*100)}:{})};
   const r=await fetch("/api/admin/manual-upi",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),cache:"no-store"}),d=await r.json();
   if(!r.ok)throw new Error(d.error);
   setVpa(d.vpa??"");setQr(d.qr?await QRCode.toDataURL(d.qr):"");setStatement(d.orders??[]);setMessage(d.message);
   if(kind!=="inspect")router.refresh();
  }catch(e){setMessage(e instanceof Error?e.message:"Review failed.");}finally{setBusy(false);}
 }
 return <div style={{display:"grid",gap:8}}>
  {["PENDING","PROCESSING"].includes(status)&&<button disabled={busy} className="button button-small" onClick={()=>void action("inspect")}>Inspect financial statement</button>}
  {vpa&&<p>UPI: {vpa}</p>}{statement.map(row=><small key={row.number}>{row.number} · {new Date(row.date).toLocaleDateString("en-IN",{timeZone:"Asia/Kolkata"})} · ₹{(row.net/100).toFixed(2)}</small>)}
  {qr&&<><a href={qr} download="verified-upi-qr.png">Download exact-amount UPI QR</a><small>Pay only once in the approved bank app. Verify bank debit before recording UTR.</small></>}
  {status==="PENDING"&&<><label>Verified beneficiary name<input value={name} onChange={e=>setName(e.target.value)} /></label><label>Settlement reference<input value={settlement} onChange={e=>setSettlement(e.target.value)} /></label><label>Verified available bank funds ₹<input type="number" step="0.01" min={amount} value={funds} onChange={e=>setFunds(e.target.value)} /></label><button disabled={busy||!name||!settlement||Number(funds)<amount} className="button button-small" onClick={()=>void action("claim")}>Claim for manual payment</button><button disabled={busy} className="button button-light" onClick={()=>void action("reject")}>Decline</button></>}
  {["PROCESSING","PAID"].includes(status)&&<><label>Verified bank reference<input value={reference} onChange={e=>setReference(e.target.value)} autoComplete="off"/></label>{status==="PROCESSING"?<><button disabled={busy||!reference} className="button button-small" onClick={()=>void action("paid")}>Record reconciled payment</button><button disabled={busy||!reference} className="button button-light" onClick={()=>void action("no-debit")}>Confirm no debit</button></>:<button disabled={busy||!reference} className="button button-light" onClick={()=>void action("reverse")}>Record verified reversal</button>}</>}
  {message&&<small role="status">{message}</small>}
 </div>;
}
