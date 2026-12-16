"use client";
import {useState} from "react";
import {estimateRoute,scenarios} from "@/lib/route-economics";
const fields=["Meal price ₹","Kitchen commission %","Platform fee ₹","Delivery collected ₹","Rider pay per route ₹","Paid drops per route","Kitchen cost per dish ₹","Payment processing ₹","Support & refunds ₹","Platform promotion ₹","Tax cost reserve ₹","Monthly overhead ₹","Operating days / month","Orders / day"];
const cash=(v:number)=>v.toLocaleString("en-IN",{currency:"INR",style:"currency"});
export function RouteEconomics(){
 const [inputs,setInputs]=useState(scenarios[0].values.map(String));
 const result=estimateRoute(inputs.map(x=>x.trim()?Number(x):NaN));
 return <section id="profitability" className="console-card">
  <span className="eyebrow">Planning only · INR</span><h2>Delivery profitability calculator</h2>
  <p>Choose an example and enter your own costs. No changes to checkout, commissions or payouts. Refresh to reset.</p>
  <div className="profit-tools">{scenarios.map(s=><button key={s.name} type="button" onClick={()=>setInputs(s.values.map(String))}>{s.name}</button>)}</div>
  <div className="profit-fields">{fields.map((label,i)=><label key={label}>{label}
    <input type="number" min={i===5||i===12?1:0} max={i===1?100:i===12?31:1e7} step={[5,12,13].includes(i)?1:"0.01"} value={inputs[i]} onChange={event=>{const next=[...inputs];next[i]=event.target.value;setInputs(next)}}/>
  </label>)}</div>
  {!result?<p role="alert">Fill all fields. Use positive whole drops, 1–31 operating days, whole daily orders and 0–100% commission. Discounts cannot exceed the bill.</p>:
   <div role="status" className={"profit-report"+(result.monthly<0?" loss":"")}>
    <strong>{cash(result.contribution)} per order after variable costs · {cash(result.monthly)} estimated monthly result</strong>
    <p>Customer before tax {cash(result.bill)} · Kitchen after costs {cash(result.kitchen)} · Rider per drop {cash(result.rider)}</p>
    <b>Suggested next step</b>
    {result.target===null?<p>Each order is at or below break-even before overhead. Find {cash(10-result.contribution)} per order to reach ₹10 contribution. Compare batching with a transparent fee before increasing volume.</p>:<p>Break-even at {result.target} orders per operating day. {result.monthly<0?"Confirm demand and route capacity before expanding.":"Check actual rider waiting time, kitchen labour and refunds before scaling."}</p>}
    {result.kitchen<0&&<p>The kitchen loses money on each dish. Review its costs and commission with the cook.</p>}
    {Number(inputs[5])>1&&<p>Only group compatible delivery windows. Include pay for each stop and return travel.</p>}
   </div>}
  <p>Include ingredients, packaging, waste and labour in kitchen cost. Use only nonrecoverable tax costs in the reserve. Verify tax treatment separately.</p>
 </section>
}