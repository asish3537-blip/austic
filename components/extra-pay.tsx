"use client";
import {menuPrice} from "@/lib/menu-price";
import {useState,useEffect} from "react";
import {useUiLanguage} from "./ui-language";
import {incomeMoney,routePay} from "@/lib/earnings-estimates";
type Row={deliveryId:string;requestId:string;rider:string;order:string;base:number;extra:number;reason:string};
const url="/api/delivery/extra-pay";
async function post(body:object){
 try{return (await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)})).ok}catch{return false}
}
function FarePreview(){
 const [menu,setMenu]=useState(69),[charge,setCharge]=useState(0),[drops,setDrops]=useState(1),[extra,setExtra]=useState(0);
 const fare=routePay(0,false)+routePay(0,true)*(drops-1)+extra;
 const gap=Math.max(0,Math.round((fare-charge*drops)*100));

 return <details className="dashboard-card"><summary>Delivery cost calculator · internal only</summary>
 <p>Example for short trips with one meal per drop. Adjust the inputs to compare costs. This does not change checkout.</p>
 <label>Kitchen payout per meal (₹)<input type="number" min={0} value={menu} onChange={e=>setMenu(Math.max(0,Number(e.target.value)))}/></label>
 <label>Delivery collected per drop (₹)<input type="number" min={0} value={charge} onChange={e=>setCharge(Math.max(0,Number(e.target.value)))}/></label>
 <label>Grouped drops<select value={drops} onChange={e=>setDrops(Number(e.target.value))}>{[1,2,3].map(n=><option key={n}>{n}</option>)}</select></label>
 <label>Extra rider pay across route (₹)<input type="number" min={0} value={extra} onChange={e=>setExtra(Math.max(0,Number(e.target.value)))}/></label>
 <p>Rider total <strong>{incomeMoney(fare)}</strong> · Paustik funding gap <strong>{incomeMoney(gap/100)}</strong></p>
 {menu>0&&[8,12].map((target,i)=>{
  const price=menuPrice(menu,target,fare/drops);
  return <p key={target}>Year {i+1} · {target}% target · <b>{incomeMoney(price)}</b> including delivery · {incomeMoney(price*drops-menu*drops-fare)} route contribution before other costs.</p>;
 })}<small>Assumes one meal per drop. Excludes taxes, payment costs, discounts and overhead. The separate collection example above does not affect the inclusive price.</small></details>;
}
export function PayReview(){
 const [rows,set]=useState<Row[]>();
 const [problem,error]=useState(false);
 useEffect(()=>{let active=true;async function read(){
 try{const r=await fetch(url,{cache:"no-store"});if(!r.ok)throw Error();const data=await r.json();if(active)set(data)}
 catch{if(active)error(true)}}
 void read();const id=setInterval(()=>void read(),20000);return()=>{active=false;clearInterval(id)}},[]);
 async function decide(row:Row,approve:boolean){
 if(!window.confirm((approve?"Approve":"Decline")+" ₹"+row.extra+" for "+row.order+"?"))return;
 const ok=await post({deliveryId:row.deliveryId,requestId:row.requestId,approve});
 error(!ok);if(ok)set(old=>old?.filter(r=>r.requestId!==row.requestId));
 }
 return <><FarePreview/><details className="dashboard-card"><summary>Rider extra pay · {rows?.length??"…"}</summary>
 <p>Paustik covers approved increases. Review before pickup. Customer and kitchen charges stay unchanged.</p>
 {problem&&<p role="alert">Could not confirm current requests. Refresh.</p>}
 {rows?.map(r=><article key={r.requestId}><b>{r.rider} · {r.order}</b><p>{r.reason}</p>
 <p>{incomeMoney(r.base)} + {incomeMoney(r.extra)} = {incomeMoney(r.base+r.extra)}</p>
 <button className="button" onClick={()=>void decide(r,true)}>Approve</button>{" "}
 <button className="button button-quiet" onClick={()=>void decide(r,false)}>Decline</button></article>)}</details></>;
}
export function ExtraPay({id,max,state,refresh}:{id:string;max:number;state?:string;refresh:()=>Promise<unknown>}){
 const {language}=useUiLanguage();
 const word=(en:string,hi:string,or:string)=>language==="hi"?hi:language==="or"?or:en;
 const [busy,set]=useState(false),[failed,error]=useState(false);
 if(state)return <small>{word("Extra pay","अतिरिक्त राशि","ଅତିରିକ୍ତ ଦେୟ")} · {state==="APPROVED"?word("Included","शामिल","ସାମିଲ"):state==="DECLINED"?word("Declined","अस्वीकृत","ଅସ୍ୱୀକୃତ"):word("Awaiting approval before pickup","पिकअप से पहले मंज़ूरी बाकी","ପିକଅପ୍ ପୂର୍ବରୁ ଅନୁମୋଦନ ବାକି")}</small>;
 if(max<1)return null;
 return <details><summary>{word("Request extra pay","अतिरिक्त राशि माँगें","ଅତିରିକ୍ତ ଦେୟ ମାଗନ୍ତୁ")}</summary>
 <form onSubmit={async e=>{e.preventDefault();const f=new FormData(e.currentTarget);set(true);
 const ok=await post({deliveryId:id,extra:Number(f.get("extra")),reason:f.get("reason")});error(!ok);if(ok)await refresh();set(false)}}>
 <label>{word("Extra","अतिरिक्त","ଅତିରିକ୍ତ")} ₹1–₹{max}<input type="number" name="extra" min={1} max={max} required/></label>
 <label>{word("Reason","कारण","କାରଣ")}<input name="reason" required minLength={3} maxLength={160}/></label>
 <p>{word("Requires approval before pickup. Never collect extra cash.","पिकअप से पहले मंज़ूरी ज़रूरी है। अतिरिक्त नकद न लें।","ପିକଅପ୍ ପୂର୍ବରୁ ଅନୁମୋଦନ ଆବଶ୍ୟକ। ଅଧିକ ନଗଦ ନିଅନ୍ତୁ ନାହିଁ।")}</p>
 <button disabled={busy} className="button">{word("Send request","अनुरोध भेजें","ଅନୁରୋଧ ପଠାନ୍ତୁ")}</button>
 {failed&&<p role="alert">{word("Refresh and try again","रीफ़्रेश करें","ପୁଣି ଲୋଡ୍ କରନ୍ତୁ")}</p>}</form></details>;
}
