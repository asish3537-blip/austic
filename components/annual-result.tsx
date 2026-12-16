"use client";
import {useState} from "react";
import {incomeMoney as money} from "@/lib/earnings-estimates";
const labels=["Other retained revenue ₹","Signed corrections to revenue ₹","Direct costs and promotions ₹","Operating expenses excluding D&A ₹","Depreciation and amortisation ₹","Net interest expense ₹","Income tax expense ₹"];
export function AnnualResult({fees}:{fees:number}){
 const [values,update]=useState(labels.map(()=>""));
 const [other,correction,direct,expenses,da,interest,tax]=values.map(Number);
 const complete=values.every((s,i)=>s.trim()!==""&&Number.isFinite(Number(s))&&(i===1||Number(s)>=0));
 const ebitda=fees+other+correction-direct-expenses;
 return <details><summary>Estimate EBITDA and net profit</summary>
  <p>Enter period totals from reconciled accounts, including zeros. Exclude partner pass-through amounts and any costs already netted from fees. Include refunds once. Include ASAP only to the extent Paustik retains revenue. Values stay in this tab.</p>
  <div className="profit-fields">{labels.map((label,i)=><label key={i}>{label}<input type="number" step="0.01" min={i===1?undefined:0} value={values[i]} onChange={e=>{const next=[...values];next[i]=e.target.value;update(next)}}/></label>)}</div>
  <div className="profit-report" role="status">{complete?<><b>Estimated EBITDA {money(ebitda)}</b><p>Estimated net profit {money(ebitda-da-interest-tax)}</p><small>Platform fees + other retained revenue + corrections − direct and operating costs = EBITDA. Net profit also subtracts D&A, interest and tax. Planning estimate only.</small></>:"Profit is unavailable until all costs and adjustments are supplied."}</div>
 </details>
}