"use client";
import {useState} from "react";
type Offer={id:string;state:"available"|"assigned"|"unavailable";at:string};
export function SkippedDeliveries({refresh,copy,time}:{refresh:()=>Promise<void>;copy:(en:string,hi:string,or:string)=>string;time:(date:string)=>string}){
 const [rows,setRows]=useState<Offer[]>([]);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 async function review(orderId?:string){
  setBusy(true);setMessage("");
  try{
   const res=await fetch("/api/delivery/offers/review",orderId?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({orderId})}:{cache:"no-store"});
   if(!res.ok){
    if(orderId)setRows(old=>old.filter(r=>r.id!==orderId));
    throw Error();
   }
   if(orderId){
    setRows(old=>old.filter(r=>r.id!==orderId));
    await refresh();
    setMessage(copy("Check available jobs to accept.","स्वीकार करने के लिए उपलब्ध काम देखें।","ଗ୍ରହଣ ପାଇଁ ଉପଲବ୍ଧ କାମ ଦେଖନ୍ତୁ।"));
   }else{
    const {offers}=await res.json();setRows(offers);
    if(!offers.length)setMessage(copy("No recent declines","कोई हाल की अस्वीकृति नहीं","କିଛି ନାହିଁ"));
   }
  }catch{setMessage(copy("Go online and refresh. This offer may have changed.","ऑनलाइन होकर फिर देखें।","ଅନଲାଇନ ହୋଇ ପୁଣି ଦେଖନ୍ତୁ।"))}
  finally{setBusy(false)}
 }
 return <details className="review-skips" onToggle={e=>{if(e.currentTarget.open&&!busy)void review()}}>
  <summary>{copy("Declined this week","इस सप्ताह अस्वीकार किए","ଏହି ସପ୍ତାହରେ ମନା କରିଛନ୍ତି")}</summary>
  <small role="status">{busy?"…":message}</small>
  {rows.map(o=><div key={o.id}><span>{time(o.at)}</span>{o.state==="available"?<button className="button" type="button" disabled={busy} onClick={()=>void review(o.id)}>{copy("Review again","फिर देखें","ପୁଣି ଦେଖନ୍ତୁ")}</button>:o.state==="assigned"?copy("Assigned","आवंटित","ନିଯୁକ୍ତ"):copy("Expired or unavailable","समाप्त या अनुपलब्ध","ସମୟ ସରିଛି ବା ଉପଲବ୍ଧ ନାହିଁ")}</div>)}
 </details>;
}
