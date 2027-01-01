"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
import {amountQr} from "@/lib/upi-address";
import QRCode from "qrcode";
export function AdminManualUpi({id,status,amount}:{id:string;status:string;amount:number}){
 const router=useRouter(),[message,setMessage]=useState(""),[vpa,setVpa]=useState(""),[qr,setQr]=useState(""),[payUri,setPayUri]=useState(""),[statement,setStatement]=useState<{number:string;date:string;net:number}[]>([]),[name,setName]=useState(""),[settlement,setSettlement]=useState(""),[funds,setFunds]=useState(""),[reference,setReference]=useState(""),[busy,setBusy]=useState(false);
 async function action(kind:string){
  if(!window.confirm(kind==="paid"?"Confirm actual bank debit, recipient, exact amount and unique UTR. This records a receipt, not a payment.":kind==="claim"?"Confirm beneficiary ownership and available settled bank funds. Approval generates the exact-amount QR and does not transfer money.":kind==="reverse"||kind==="no-debit"?"Confirm bank evidence of reversal or no debit. Never release an uncertain transfer.":"Confirm review. No transfer will be submitted."))return;
  setBusy(true);setMessage("");setQr("");setPayUri("");setVpa("");setStatement([]);
  try{
   const body={id,action:kind,confirmed:true,...(kind==="claim"?{beneficiaryName:name,settlementReference:settlement,amountPaise:Math.round(amount*100),verifiedFundsPaise:Math.round(Number(funds)*100)}:["paid","reverse","no-debit"].includes(kind)?{reference,amountPaise:Math.round(amount*100)}:{})};
   const r=await fetch("/api/admin/manual-upi",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),cache:"no-store"}),d=await r.json();
   if(!r.ok)throw new Error(d.error);
   if(d.vpa){
    const due=Math.round(amount*100);
    if(d.amountPaise!==due||Boolean(d.qr)!==Boolean(d.claimed)||(d.qr&&d.qr!==amountQr(d.vpa,due))){
     router.refresh();
     throw new Error("Settlement details changed. Refresh and inspect again before paying.");
    }
    if(d.qr){setQr(await QRCode.toDataURL(d.qr,{width:360,margin:4}));setPayUri(d.qr);}
    setVpa(d.vpa);setStatement(d.orders);
   }
   setMessage(d.message);
   if(kind!=="inspect")router.refresh();
  }catch(e){setMessage(e instanceof Error?e.message:"Review failed.");}finally{setBusy(false);}
 }
 return <div style={{display:"grid",gap:8}}>
  {["PENDING","PROCESSING"].includes(status)&&<button disabled={busy} className="button button-small" onClick={()=>void action("inspect")}>Review payout statement</button>}
  {statement.map(row=><small key={row.number}>{row.number} · {new Date(row.date).toLocaleDateString("en-IN",{timeZone:"Asia/Kolkata"})} · ₹{(row.net/100).toFixed(2)}</small>)}
  {vpa&&["PENDING","PROCESSING"].includes(status)&&<section aria-label="Manual UPI settlement" style={{display:"grid",gap:8,overflowWrap:"anywhere"}}>
   <strong>Net payable ₹{amount.toFixed(2)}</strong>
   <span>UPI ID <bdi>{vpa}</bdi></span>
   <button type="button" className="button button-light" onClick={async()=>{
    try{await navigator.clipboard.writeText(vpa);setMessage("UPI ID copied.");}
    catch{setMessage("Select the UPI ID above to copy it manually.");}
   }}>Copy UPI ID</button>
   {qr&&status==="PROCESSING"?<>
    <small>Check for an existing debit first. Pay only once. Verify the recipient and amount in your bank app.</small>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={qr} width={216} height={216} style={{maxWidth:"100%",height:"auto"}} alt={`UPI QR for ₹${amount.toFixed(2)} to ${vpa}`}/>
    <a href={qr} download="verified-upi-qr.png" className="button button-light button-small">Download payment QR</a>
    {payUri&&<a href={payUri} className="button button-small">Open UPI payment app</a>}
    <small>Scan from a second device or open your UPI app. This only opens the payment screen; you must approve the transfer in your bank app.</small>
    <small>Record the UTR only after confirming the debit.</small>
   </>:<small>For verification only. Approve this payout before sending money.</small>}
  </section>}
  {status==="PENDING"&&<><label>Verified beneficiary name<input value={name} onChange={e=>setName(e.target.value)} /></label><label>Settlement reference<input value={settlement} onChange={e=>setSettlement(e.target.value)} /></label><label>Verified available bank funds ₹<input type="number" step="0.01" min={amount} value={funds} onChange={e=>setFunds(e.target.value)} /></label><button disabled={busy||!vpa||!name||!settlement||Number(funds)<amount} className="button button-small" onClick={()=>void action("claim")}>Approve & generate payment QR</button><button disabled={busy} className="button button-light" onClick={()=>void action("reject")}>Decline</button></>}
  {["PROCESSING","PAID"].includes(status)&&<><label>Verified bank reference<input value={reference} onChange={e=>setReference(e.target.value)} autoComplete="off"/></label>{status==="PROCESSING"?<><button disabled={busy||!reference} className="button button-small" onClick={()=>void action("paid")}>Record reconciled payment</button><button disabled={busy||!reference} className="button button-light" onClick={()=>void action("no-debit")}>Confirm no debit</button></>:<button disabled={busy||!reference} className="button button-light" onClick={()=>void action("reverse")}>Record verified reversal</button>}</>}
  {message&&<small role="status">{message}</small>}
 </div>;
}
