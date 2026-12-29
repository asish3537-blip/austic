"use client";
import {useState} from "react";
import {financeCsv,type FinanceRow} from "@/lib/finance-review";
const money=(n:number)=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR"}).format(n/100);
const fields=["kitchen","rider","service"] as const;
export function FinanceReview({rows}:{rows:FinanceRow[]}){
 const [filter,set]=useState({kitchen:"",rider:"",service:"",day:""});
 const [hidden,hide]=useState<string[]>([]);
 const [first,pin]=useState("");
 const selected=rows.filter(r=>fields.every(k=>!filter[k]||r[k]===filter[k])&&(!filter.day||r.day===filter.day));
 const sum=(key:"gateway"|"cash"|"gross"|"postDeliveryCommission"|"kitchenPayable"|"riderPayable"|"walletChange"|"outstanding"|"reserved"|"deliveryPromoKitchen"|"deliveryPromoPaustik")=>selected.reduce((n,r)=>n+(r[key]??0),0);
 const delivered=selected.filter(r=>r.status==="DELIVERED");
 const cards=[
  ["Customer collections",money(sum("gateway")+sum("cash"))],["Delivered orders",String(delivered.length)],
  ["Platform gross fees",delivered.some(r=>r.gross===null)?"Review":money(sum("gross"))],
  ["5% order commission",delivered.some(r=>r.commissionReview)? "Review":money(sum("postDeliveryCommission"))],["Net contribution","Costs required"],["Delivered · kitchen promotion share",money(delivered.reduce((n,r)=>n+(r.deliveryPromoKitchen??0),0))],["Delivered · Paustik promotion share",money(delivered.reduce((n,r)=>n+(r.deliveryPromoPaustik??0),0))],["Kitchen payable",money(sum("kitchenPayable"))],
  ["Rider payable",money(sum("riderPayable"))],["Wallet change / refunds due",money(sum("walletChange"))+" / "+money(sum("outstanding"))],
  ["Pending payouts · reserved",money(sum("reserved"))]
 ].sort(([a],[b])=>Number(b===first)-Number(a===first));
 function download(){
   const url=URL.createObjectURL(new Blob([financeCsv(selected)],{type:"text/csv;charset=utf-8"}));
   const a=document.createElement("a");a.href=url;a.download="paustik-orders-paise.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 return <section className="console-card"><h2>Order reconciliation</h2>
 <p>Meal and product orders in this period, by service day (IST). Collections include identified live captures and rider cash. Wallet change is for these orders only. Reserved payouts are included in payables.</p>
 <div style={{display:"flex",flexWrap:"wrap",gap:8}}>
 <label>Day <input type="date" value={filter.day} onChange={e=>set({...filter,day:e.target.value})}/></label>
 {fields.map(k=><label key={k}>{k} <select style={{minHeight:44,maxWidth:220}} value={filter[k]} onChange={e=>set({...filter,[k]:e.target.value})}><option value="">All</option>{Array.from(new Set(rows.map(r=>r[k]))).sort().map(v=><option key={v}>{v}</option>)}</select></label>)}
 <button type="button" className="button" disabled={!selected.length} onClick={download}>CSV · paise</button></div>
 <details><summary>Choose visible cards and first card</summary>
 {cards.map(([name])=><div key={name}><label><input type="checkbox" checked={!hidden.includes(name)} onChange={()=>hide(hidden.includes(name)?hidden.filter(n=>n!==name):[...hidden,name])}/>{name}</label> <button type="button" onClick={()=>pin(name)}>Move first</button></div>)}</details>
 {!selected.length?<p>No matching orders.</p>:<><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(165px,100%),1fr))",gap:10}}>
 {cards.filter(([k])=>!hidden.includes(k)).map(([k,v])=><div key={k} style={{padding:12,border:"1px solid currentColor",borderRadius:14,overflowWrap:"anywhere"}}>{k}<br/><strong>{v}</strong></div>)}</div>
 <details><summary>{selected.length} orders · show funding and earnings</summary>
 {selected.map(r=><details key={r.order}><summary>{r.day} · {r.order} · {money(r.total)} · {r.status}</summary>
 <dl>{Object.entries(r).map(([k,v])=><div key={k}><dt>{k.replace(/[A-Z]/g,s=>" "+s.toLowerCase())}</dt><dd>{typeof v==="number"?money(v):v??"Unverified"}</dd></div>)}</dl></details>)}</details></>}
 </section>;
}
