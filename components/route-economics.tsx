"use client";
import {useState} from "react";
import {estimateDelivery,estimateRoute,scenarios} from "@/lib/route-economics";
const fields=["Meal price ₹","Kitchen commission %","Platform fee ₹","Delivery collected ₹","Rider pay per route ₹","Paid drops per route","Kitchen cost per dish ₹","Payment processing ₹","Support & refunds ₹","Platform promotion ₹","Tax cost reserve ₹","Monthly overhead ₹","Operating days / month","Orders / day"];
const cash=(v:number)=>v.toLocaleString("en-IN",{currency:"INR",style:"currency"});
function RouteScenarios(){
 const [inputs,setInputs]=useState(scenarios[0].values.map(String));
 const result=estimateRoute(inputs.map(x=>x.trim()?Number(x):NaN));
 return <section id="route-scenarios" className="console-card">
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
}const labels=["Item subtotal ₹","Distance km","Base fare ₹","Included km","Extra ₹ per km","Bonus beyond km","Rider bonus %","Kitchen fixed ₹","Kitchen share to Paustik %","Customer platform fee ₹","Paustik-funded discount ₹","Other cost per order ₹","Monthly overhead ₹","Orders per day","Days per month","Target per order ₹"];
function DeliveryPlan({initial}:{initial:number[]}){
 const [values,setValues]=useState(initial.map(String));
 const result=estimateDelivery(values.map(v=>v.trim()?Number(v):NaN));
 return <>
  <p>Private calculation only. Editing these numbers leaves checkout and payouts unchanged. Extra distance is prorated. Beyond the threshold, the rider receives a bonus on the full fare.</p>
  <div className="profit-fields">{labels.map((label,i)=><label key={label}>{label}
   <input type="number" min={i===14?1:0} step={[13,14].includes(i)?1:0.01} value={values[i]} onChange={e=>setValues(values.map((old,j)=>i===j?e.target.value:old))}/>
  </label>)}</div>
  <button type="button" onClick={()=>setValues(initial.map(String))}>Reset assumptions</button>
  {result?<div role="status" className={"profit-report"+(result.monthly<0?" loss":"")}>
    <strong>{cash(result.unit)} per order after variable costs</strong>
    <p>Customer before tax {cash(result.bill)} · Kitchen {cash(result.kitchen)} · Rider {cash(result.rider)} including {cash(result.premium)} bonus</p>
    <p>Paustik gross fees {cash(result.gross)} including {cash(result.commission)} from the kitchen. Delivery fare goes to the rider.</p>
    <p>Projected month {cash(result.monthly)} · Projected year {cash(result.year)} at the same volume</p>
    <p>{result.gap?cash(result.gap)+" short of the target per order. Check discount funding and processing costs.":"Target reached before overhead."} {result.breakEven===null?"Each order needs a positive contribution to cover overhead.":"Break-even volume per day · "+result.breakEven}</p>
    <small>Enter actual processing, support, refund and other costs before relying on the projection. Zero is a placeholder.</small>
  </div>:<p role="alert">Check rates, days and quantities. Kitchen deductions cannot exceed the item subtotal. Discounts cannot exceed the bill.</p>}
 </>;
}

export function RouteEconomics({initial}:{initial:number[]}){
 const [mode,setMode]=useState("Delivery split");
 return <section id="profitability" className="console-card">
  <span className="eyebrow">Admin · Planning only</span><h2>Delivery profitability</h2>
  <div className="profit-tools">{["Delivery split","Route scenarios"].map(label=><button className={mode===label?"button":"button button-quiet"} type="button" aria-pressed={mode===label} key={label} onClick={()=>setMode(label)}>{label}</button>)}</div>
  <div hidden={mode!=="Delivery split"}><DeliveryPlan initial={initial}/></div>
  <div hidden={mode!=="Route scenarios"}><RouteScenarios/></div>
 </section>
}
