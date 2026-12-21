"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
type Action="release-earning"|"approve-request"|"reject-request";
export function AdminPayoutReview({id,action,label}:{id:string;action:Action;label:string}){
  const router=useRouter(),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
  async function review(){
    const confirmation=action==="release-earning"
      ?"Confirm you have reconciled the real payment, the delivered order, refund status and this partner share against actual received funds. This marks the earning available but sends no money."
      :"Confirm this review. No bank transfer will be initiated.";
    if(!window.confirm(confirmation))return;
    setBusy(true);setMessage("");
    try{const res=await fetch("/api/admin/payout-review",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id,action,confirmed:true})});const data=await res.json();if(!res.ok)throw new Error(data.error||"Unable to save review.");setMessage(data.message);router.refresh();}
    catch(e){setMessage(e instanceof Error?e.message:"Review failed.");}finally{setBusy(false);}
  }
  return <div><button className="button button-small" type="button" disabled={busy} onClick={()=>void review()}>{busy?"Saving…":label}</button>{message&&<small role="status">{message}</small>}</div>;
}
