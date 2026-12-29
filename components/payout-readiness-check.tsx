"use client";
import {useState} from "react";

type Readiness={credentialsConfigured:boolean;webhookConfigured:boolean;allowlistAttested:boolean;transferEnabled:boolean;liveEnvironment:boolean};
type Provider={contacts:boolean;fundAccounts:boolean;payoutHistory:boolean;readAccessVerified:boolean};
export function PayoutReadinessCheck({initial}:{initial:Readiness}){
 const [readiness,setReadiness]=useState(initial),[provider,setProvider]=useState<Provider|null>(null),[checked,setChecked]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState("");
 async function check(){
  if(busy)return;setBusy(true);setError("");setChecked(false);setProvider(null);
  try{
   const r=await fetch("/api/admin/payout-readiness",{method:"POST",cache:"no-store",signal:AbortSignal.timeout(15000)});
   if(!r.ok)throw Error("Payout status could not be checked.");
   const data=await r.json();
   setReadiness(data.readiness);setProvider(data.provider);setChecked(true);
  }catch{setError("Payout status could not be checked. Please retry.");}
  finally{setBusy(false);}
 }
 const status=(value:boolean)=>value?"Configured":"Pending";
 return <section aria-label="RazorpayX readiness" style={{marginBlock:12,minWidth:0,overflowWrap:"anywhere"}}>
  <h3>RazorpayX readiness</h3>
  <dl className="kitchen-plan-totals">
   <div><dt>API credentials, payout account and limit</dt><dd>{status(readiness.credentialsConfigured)}</dd></div>
   <div><dt>Dedicated webhook secret</dt><dd>{status(readiness.webhookConfigured)}</dd></div>
   <div><dt>Fixed server IP allowlist reviewed</dt><dd>{readiness.allowlistAttested?"Attested by operator":"Pending"}</dd></div>
   <div><dt>Actual transfer switch</dt><dd>{readiness.transferEnabled?(readiness.liveEnvironment?"Enabled":"Test only"):"Disabled"}</dd></div>
  </dl>
  <button className="button button-quiet" type="button" onClick={check} disabled={busy}>{busy?"Checking…":"Check provider read access"}</button>
  {checked&&<div role="status" style={{marginBlock:8}}>
   {provider?<><p><strong>{provider.readAccessVerified?"Read access verified":"Read access incomplete"}</strong></p><ul><li>Contacts: {provider.contacts?"Accessible":"Not verified"}</li><li>Fund accounts: {provider.fundAccounts?"Accessible":"Not verified"}</li><li>Payout history: {provider.payoutHistory?"Accessible":"Not verified"}</li></ul><small>This does not verify sufficient funds, outgoing transfer rights or webhook delivery.</small></>:<p>Complete the server configuration before checking RazorpayX.</p>}
  </div>}
  {error&&<p role="alert">{error}</p>}
  <p>Read-only check. No actual payout is submitted.</p>
 </section>;
}
