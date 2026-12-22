"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
type Action="release-earning"|"approve-request"|"reject-request"|"reconcile-request";
export function AdminPayoutReview({id,action,label,needsReference=false,disabled=false}:{id:string;action:Action;label:string;needsReference?:boolean;disabled?:boolean}){
 const router=useRouter(),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[providerId,setProviderId]=useState("");
 async function review(){
  const confirmation=action==="release-earning"?"Confirm the captured real payment, bank settlement, completed delivery, refund status and partner share. This releases an earning, not money.":action==="approve-request"?"Confirm you verified the beneficiary in RazorpayX, the completed orders, actual settled funds and the exact net amount. This initiates a real bank/UPI transfer.":action==="reconcile-request"?"Fetch the existing RazorpayX transfer status. No new transfer will be submitted.":"Decline this request without sending funds?";
  if(!window.confirm(confirmation))return;
  setBusy(true);setMessage("");
  try{const res=await fetch("/api/admin/payout-review",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id,action,confirmed:true,...(providerId?{providerId:providerId.trim()}:{})})});const data=await res.json();if(!res.ok)throw new Error(data.error||"Unable to save review.");setMessage(data.message);router.refresh();}
  catch(e){setMessage(e instanceof Error?e.message:"Review failed.");}finally{setBusy(false);}
 }
 return <div style={{display:"grid",gap:6}}>{needsReference&&<label>Existing RazorpayX payout ID<input value={providerId} onChange={e=>setProviderId(e.target.value)} placeholder="pout_…" autoComplete="off"/></label>}<button className="button button-small" type="button" disabled={disabled||busy||(needsReference&&!/^pout_[A-Za-z0-9]+$/.test(providerId.trim()))} onClick={()=>void review()}>{busy?"Saving…":label}</button>{message&&<small role="status">{message}</small>}</div>;
}
