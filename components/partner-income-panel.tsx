"use client";
import {CoinRewardsPanel} from "./coin-rewards-panel";
import {PayoutDestinations} from "@/components/payout-destinations";
import Link from "next/link";
import {UiText,useUiLanguage} from "@/components/ui-language";
import {AppIcon} from "@/components/app-icon";
import { useEffect, useState } from "react";
import type { loadPartnerIncome } from "@/lib/partner-income";
import { estimateShares, routePay, incomeMoney } from "@/lib/earnings-estimates";
type Income = Awaited<ReturnType<typeof loadPartnerIncome>>;
export function PartnerIncomePanel({ role,compact=false }: { role:"MOTHER"|"DELIVERY_AGENT";compact?:boolean }) {
  const [data,setData]=useState<Income|null>(null),[days,setDays]=useState(30),[error,setError]=useState("");
  const [revision,setRevision]=useState(0);
  const [destinationId,setDestinationId]=useState(""),[destinationLabel,setDestinationLabel]=useState(""),[destinationReady,setDestinationReady]=useState(false),[payoutOpen,setPayoutOpen]=useState(false);
  const [payoutReview,setPayoutReview]=useState<{destinationId:string;label:string;netPaise:number}|null>(null);
  const [payoutBusy,setPayoutBusy]=useState(false),[payoutMessage,setPayoutMessage]=useState("");
  async function requestPayout(reviewOnly=false){
    if(!data||data.payoutRequestBlocked||!destinationReady||payoutBusy||!payoutReview||payoutReview.destinationId!==destinationId||payoutReview.netPaise!==Math.round(data.requestable*100))return;
    setPayoutBusy(true);setPayoutMessage("");
    try {const response=await fetch("/api/partner/payouts",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({destinationId,expectedNetPaise:payoutReview.netPaise,...(reviewOnly?{reviewOnly:true}:{})})});const result=await response.json();if(reviewOnly&&response.status===202&&result.reviewOnly){setPayoutMessage("Finance review requested. Your earnings remain available.");setPayoutReview(null);return;}if(!response.ok||response.status!==201||!result.id)throw new Error(result.error||"Unable to request payout.");setPayoutMessage(result.message+(result.id?" · Request reference: "+result.id.replaceAll("-",""):""));setPayoutReview(null);setRevision(n=>n+1);}
    catch(error){setPayoutMessage(error instanceof Error?error.message:"Unable to request payout.");setPayoutReview(null);setRevision(n=>n+1);}
    finally{setPayoutBusy(false);}
  }
  const [count,setCount]=useState(10),[mealPrice,setMealPrice]=useState(69),[km,setKm]=useState(3);
  useEffect(()=>{let active=true;async function load(){if(document.visibilityState!=="visible")return;try{const r=await fetch("/api/partner/earnings?days="+days,{cache:"no-store"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Income could not load.");if(active){setData(d);setError("");}}catch(e){if(active)setError(e instanceof Error?e.message:"Income could not load.");}}void load();window.addEventListener("paustik-income-updated",load);return()=>{active=false;window.removeEventListener("paustik-income-updated",load);};},[days,revision]);
  const [cost,setCost]=useState("");
  const {language}=useUiLanguage();const scenario=data?estimateShares(mealPrice,30,km,data.policy):null;
 const word=(en:string,hi:string,or:string)=>language==="hi"?hi:language==="or"?or:en;
  const partnerWallet=data&&!error&&data.days===days&&<details className="partner-payout">
   <summary>Paustik Pay · {word("Earnings wallet","कमाई वॉलेट","ଆୟ ୱାଲେଟ୍")}</summary>
   <dl>
    <div><dt>{role==="MOTHER"?word("Net meal sales","शुद्ध भोजन बिक्री","ନିଟ୍ ଭୋଜନ ବିକ୍ରି"):word("Net delivery earnings","शुद्ध डिलीवरी आय","ନିଟ୍ ଡେଲିଭରି ଆୟ")} · {data.days} {word("days","दिन","ଦିନ")}</dt><dd>{incomeMoney(data.totals.recorded)}</dd></div>
    <div><dt>{word("Pending earnings","लंबित आय","ବାକି ଆୟ")}</dt><dd>{incomeMoney(data.totals.pending)}</dd></div>
    <div><dt>{word("Net tips awaiting settlement","निपटान के लिए लंबित टिप","ସେଟଲମେଣ୍ଟ ଅପେକ୍ଷାରେ ଟିପ୍")}</dt><dd>{data.heldTipPaise==null?word("Unavailable","उपलब्ध नहीं","ଉପଲବ୍ଧ ନାହିଁ"):incomeMoney(data.heldTipPaise/100)}</dd></div>
    <div><dt><UiText text="Available for payout"/></dt><dd>{incomeMoney(data.requestable)}</dd></div>
    <div><dt>{word("Paid in period","अवधि में भुगतान","ଅବଧିରେ ପ୍ରଦତ୍ତ")}</dt><dd>{incomeMoney(data.totals.payoutPaid)}</dd></div>
   </dl>
  </details>;
  const payoutCanReview=Boolean(data&&!error&&!data.payoutRequestBlocked&&data.requestable>=1&&destinationReady&&destinationId&&!payoutBusy);
  const reviewMatches=Boolean(payoutReview&&data&&destinationId===payoutReview.destinationId&&destinationLabel===payoutReview.label&&Math.round(data.requestable*100)===payoutReview.netPaise);
  const payoutState=(status:string)=>status==="PENDING"?"Awaiting admin approval":status==="APPROVED"||status==="PROCESSING"?"Approved · payment pending":status==="PAID"?"Paid · receipt recorded":status==="CANCELLED"?"Declined or cancelled":status.toLowerCase().replaceAll("_"," ");
  const payout=<details className="partner-payout" id="partner-payouts" open={payoutOpen} onToggle={event=>setPayoutOpen(event.currentTarget.open)}>
 <summary><UiText text="Request payout & track status"/></summary>
 {data&&!error?<><h3><UiText text="Recorded earnings"/></h3><dl>
 <div><dt><UiText text="Today"/> · IST</dt><dd>{incomeMoney(data.todayRecorded)}</dd></div>
 <div><dt><UiText text="Earned since Monday"/> · IST</dt><dd>{incomeMoney(data.weekEarned)}</dd></div>
 <div><dt><UiText text="Paid since Monday"/> · IST</dt><dd>{incomeMoney(data.weekPaid)}</dd></div>
 <div><dt><UiText text="Last"/> 7 <UiText text="days"/></dt><dd>{incomeMoney(data.weekRecorded)}</dd></div>
 <div><dt><UiText text="This month"/></dt><dd>{incomeMoney(data.monthRecorded)}</dd></div>
</dl><h3><UiText text="Payouts & history"/></h3><dl>
 <div><dt><UiText text="Available for payout"/></dt><dd>{incomeMoney(data.requestable)}</dd></div>
 <div><dt><UiText text="Pending earnings"/></dt><dd>{incomeMoney(data.totals.pending)}</dd></div>
 <div><dt><UiText text="Paid in selected period"/> · {days} <UiText text="days"/></dt><dd>{incomeMoney(data.totals.payoutPaid)}</dd></div>
 </dl>
 <p><UiText text="Estimates are not withdrawable. Only approved earnings from completed weeks may be requested."/></p>
 <h3><UiText text="Weekly payout breakdown"/></h3>
 <dl><div><dt><UiText text="Completed before"/> {new Date(data.weekCutoff).toLocaleDateString("en-IN",{timeZone:"Asia/Kolkata"})}</dt><dd>{incomeMoney(data.weeklyGross)}</dd></div>
 <div><dt><UiText text="Recorded partner fees"/></dt><dd>{incomeMoney(data.weeklyCommission)}</dd></div>
 <div><dt><UiText text="Net eligible payout"/></dt><dd>{incomeMoney(data.requestable)}</dd></div></dl>
 <PayoutDestinations selected={destinationId} onSelect={setDestinationId} onLabel={setDestinationLabel} onReady={setDestinationReady} locked={data.payoutRequestBlocked||payoutBusy}/>
</>:<p role="status">{error||"Loading income…"}</p>}
 {data&&<div className="partner-payout-request">
 <h3><UiText text="2. Review & submit"/></h3>
 {data.payoutRequestBlocked?<p role="status"><UiText text="Your payout is awaiting approval or payment. Track it in Recent payouts below. No new request is needed."/></p>:data.requestable<1?<p role="status"><UiText text="No approved earnings from a completed week are available yet. You can still save your UPI destination."/></p>:reviewMatches&&payoutReview?<section aria-label="Confirm payout request" style={{display:"grid",gap:8,minWidth:0}}>
  <dl><div><dt><UiText text="Receiving account"/></dt><dd><bdi>{payoutReview.label}</bdi></dd></div><div><dt><UiText text="Net eligible payout"/></dt><dd>{incomeMoney(payoutReview.netPaise/100)}</dd></div></dl>
  <small><UiText text={payoutReview.netPaise>500000?"Above ₹5,000. Finance review does not reserve or transfer money.":"Submit for admin approval. Paustik will verify the destination and settled funds before paying."}/></small>
  <button className="button" type="button" disabled={!payoutCanReview} onClick={()=>void requestPayout(payoutReview.netPaise>500000)}><UiText text={payoutBusy?"Submitting…":payoutReview.netPaise>500000?"Submit finance review":"Submit payout for approval"}/></button>
  <button className="button button-light button-small" type="button" disabled={payoutBusy} onClick={()=>setPayoutReview(null)}><UiText text="Back"/></button>
 </section>:<button className="button button-small" type="button" disabled={!payoutCanReview} onClick={()=>{setPayoutMessage("");setPayoutReview({destinationId,label:destinationLabel,netPaise:Math.round(data.requestable*100)});}}><UiText text="Continue to payout review"/> · {incomeMoney(data.requestable)}</button>}
 <small><UiText text="A request or approval is not proof of bank credit. After finance sends the UPI payment, the verified receipt appears in payout history."/></small>
 {payoutMessage&&<p role="status"><UiText text={payoutMessage}/></p>}</div>}

 {data&&!error&&<> <h3><UiText text="Recent payouts"/></h3>
 {!data.payouts.length?<p><UiText text="No payout records yet."/></p>:<ul>{data.payouts.map(row=><li key={row.id}><span>{new Date(row.at).toLocaleDateString("en-IN",{timeZone:"Asia/Kolkata"})} · {payoutState(row.status)}</span><b>{incomeMoney(row.amount)}</b>{row.gross!=null&&row.fees!=null&&<small>{word("Gross","सकल","ମୋଟ")} {incomeMoney(row.gross)} · <UiText text="Recorded partner fees"/> {incomeMoney(row.fees)} · {word("Net","शुद्ध","ନିଟ୍")} {incomeMoney(row.amount)}</small>}<small style={{overflowWrap:"anywhere"}}><UiText text="Request reference"/>: {row.id.replaceAll("-","")}</small>{row.providerStatus&&<small>{row.providerStatus}{row.reference&&" · "+row.reference}{row.utr&&" · UTR "+row.utr}</small>}</li>)}</ul>}</>}
 <Link href="/help"><UiText text="Get payout help"/> →</Link>
 </details>;
 const states:Record<string,string>={
   PENDING:word("Pending settlement","निपटान बाकी","ଦେୟ ବାକି"),
   REVIEW:word("Share needs review","हिस्से की जाँच बाकी","ଭାଗ ଯାଞ୍ଚ ବାକି"),
   CHECK_PAYMENT:word("Check payment","भुगतान जाँचें","ଦେୟ ଯାଞ୍ଚ କରନ୍ତୁ"),
   AVAILABLE:word("Available","उपलब्ध","ଉପଲବ୍ଧ"), PAID:word("Paid","भुगतान हुआ","ଦେୟ ପୈଠ ହୋଇଛି"),
   REVERSED:word("Reversed","वापस किया गया","ଫେରସ୍ତ ହୋଇଛି")
 };
 const deliveries=data?.completed??[];
 const history=data&&<details className="settled-work settled-work-compact">
   <summary><strong>{word("Delivered orders","डिलीवर हुए ऑर्डर","ପହଞ୍ଚିଥିବା ଅର୍ଡର")} · {deliveries.length}</strong>
   <span><UiText text="Last"/> {days} <UiText text="days"/></span></summary>
   {deliveries.length===0&&<p><UiText text="No delivered orders in this period."/></p>}
   {deliveries.length>0&&<div className="settled-items">{deliveries.map(row=><div key={row.id}>
    <div><strong>{row.orderNumber}</strong><small>{new Date(row.at).toLocaleDateString(language==="or"?"or-IN":language==="hi"?"hi-IN":"en-IN",{day:"numeric",month:"short",timeZone:"Asia/Kolkata"})} · {states[row.status]??row.status}</small></div>
    <div><b>{row.amount===null||row.status==="REVERSED"?"—":incomeMoney(row.amount)}</b>
    </div>
   </div>)}</div>}
   <small>{word("Weekly settlement review · Pending amounts are not yet payable.","साप्ताहिक समीक्षा · लंबित राशि अभी देय नहीं है।","ସାପ୍ତାହିକ ସମୀକ୍ଷା · ବାକି ରାଶି ଏବେ ଉଠାଇ ହେବ ନାହିଁ।")}</small>
   {deliveries.some(r=>r.status==="REVIEW")&&<Link href="/help"><UiText text="Get payout help"/> →</Link>}
 </details>;
 const detailed = <section className="partner-income-panel" id="partner-income">{!compact&&<>{partnerWallet}{history}{payout}</>}<div className="income-panel-heading"><div><span className="eyebrow"><UiText text={"Your work, clearly valued"}/></span><h2><UiText text={role==="MOTHER"?"Kitchen income":"Delivery income"}/></h2></div><label><UiText text={"Period"}/><select value={days} onChange={e=>setDays(Number(e.target.value))}>{[7,30,90].map(n=><option key={n} value={n}><UiText text={"Last"}/>{" "}{n}{" "}<UiText text={"days"}/></option>)}</select></label><button type="button" className="button button-small" onClick={()=>setRevision(n=>n+1)}><UiText text="Refresh income"/></button></div>{error&&<p role="alert">{error}</p>}{!data&&!error&&<p><UiText text={"Loading income…"}/></p>}{data&&<><div className="income-cards"><article><span><UiText text={"This month · recorded earnings"}/></span><strong>{incomeMoney(data.monthRecorded)}</strong><small><UiText text={"Calendar month in India time"}/></small></article><article className="income-forecast"><span><UiText text={"This month · booked estimate"}/></span><strong>{incomeMoney(data.monthBooked)}</strong><small><UiText text={"Completed and open booked work, before operating costs"}/></small></article><article><span><UiText text={"Recorded earnings"}/></span><strong>{incomeMoney(data.totals.recorded)}</strong><small><UiText text={"Non-reversed ledger entries in this period"}/></small></article><article><span><UiText text={"Available for payout"}/></span><strong>{incomeMoney(data.requestable)}</strong><small><UiText text={"Approved and unreserved earnings (weekly cutoff applies)"}/></small></article><article><span><UiText text={"Payouts recorded paid"}/></span><strong>{incomeMoney(data.totals.payoutPaid)}</strong><small><UiText text={"From payout records, not a bank balance"}/></small></article><article className="income-forecast"><span><UiText text={"Expected from open work"}/></span><strong>{incomeMoney(data.totals.futureEstimate)}</strong><small><UiText text={role==="MOTHER"?"Booked open meals":"Your accepted open jobs"}/>{" "}<UiText text={"· estimate only"}/></small></article></div><p className="income-assumption">{role==="MOTHER"?word("Menu estimates before ingredient and operating costs.","सामग्री और संचालन लागत से पहले मेनू अनुमान।","ଉପାଦାନ ଓ ପରିଚାଳନା ଖର୍ଚ୍ଚ ପୂର୍ବରୁ ମେନୁ ଆକଳନ।"):word("Delivery estimates before operating costs; final settlement may differ.","संचालन लागत से पहले डिलीवरी अनुमान; अंतिम भुगतान बदल सकता है।","ପରିଚାଳନା ଖର୍ଚ୍ଚ ପୂର୍ବରୁ ଡେଲିଭରି ଆକଳନ; ଶେଷ ଦେୟ ଭିନ୍ନ ହୋଇପାରେ।")}{" "}<UiText text={"Estimated shares for delivered work in this period:"}/>{" "}<strong>{incomeMoney(data.totals.completedEstimate)}</strong><UiText text={". Estimates are not paid balances."}/></p><details className="income-details"><summary><UiText text={"Plan your potential earnings"}/></summary><div className="income-calculator"><label><UiText text={role==="MOTHER"?"Meals":"Deliveries"}/><input type="number" min={0} max={1000} value={count} onChange={e=>setCount(Math.min(1000,Math.max(0,Number(e.target.value))))}/></label>{role==="MOTHER"?<label><UiText text={"Food price per meal · ₹"}/><input type="number" min={0} max={1000} value={mealPrice} onChange={e=>setMealPrice(Math.min(1000,Math.max(0,Number(e.target.value))))}/></label>:<label><UiText text={"Average straight-line km"}/><input type="number" min={0} max={30} step="0.1" value={km} onChange={e=>setKm(Math.min(30,Math.max(0,Number(e.target.value))))}/></label>}<label>{role==="MOTHER"?"Ingredients, packing and labour per meal · ₹":"Fuel and running costs per delivery · ₹"}<input type="number" min="0" step="0.01" value={cost} placeholder="Enter cost" onChange={e=>setCost(e.target.value)}/></label><strong>Estimated payout {incomeMoney(count*(role==="MOTHER"?scenario!.mother:routePay(scenario!.courier,false)))}</strong>{cost!==""&&Number(cost)>=0&&<output>After your costs {incomeMoney(count*((role==="MOTHER"?scenario!.mother:routePay(scenario!.courier,false))-Number(cost)))}</output>}</div><small><UiText text={"What-if calculation only. Jobs, demand, costs and final settlement are not guaranteed."}/></small></details><details className="income-details"><summary><UiText text={"Order estimates, ledger and payout history"}/></summary><h3><UiText text={"Latest order estimates"}/></h3><ul>{data.rows.map(row=><li key={row.id}><span><strong>{row.orderNumber}</strong><small>{row.status.toLowerCase().replaceAll("_"," ")} · {new Date(row.scheduledFor).toLocaleDateString("en-IN",{timeZone:"Asia/Kolkata"})}</small></span><b>{incomeMoney(row.estimate)} <small><UiText text={"estimate"}/></small></b></li>)}</ul><h3><UiText text={"Recorded earnings ledger"}/></h3>{!data.ledger.length&&<p><UiText text={"No earnings have been posted to your ledger yet."}/></p>}<ul>{data.ledger.map(row=><li key={row.id}><span>{row.orderNumber}<small>{row.status.toLowerCase()}</small></span><b>{incomeMoney(row.amount)}</b></li>)}</ul><h3><UiText text={"Payout records"}/></h3>{!data.payouts.length&&<p><UiText text={"No payout records yet."}/></p>}<ul>{data.payouts.map(row=><li key={row.id}><span>{new Date(row.at).toLocaleDateString("en-IN",{timeZone:"Asia/Kolkata"})}<small>{row.status.toLowerCase()}</small></span><b>{incomeMoney(row.amount)}</b>{row.gross!=null&&row.fees!=null&&<small>{word("Gross","सकल","ମୋଟ")} {incomeMoney(row.gross)} · <UiText text="Recorded partner fees"/> {incomeMoney(row.fees)} · {word("Net","शुद्ध","ନିଟ୍")} {incomeMoney(row.amount)}</small>}<small style={{overflowWrap:"anywhere"}}><UiText text="Request reference"/>: {row.id.replaceAll("-","")}</small>{row.providerStatus&&<small>{row.providerStatus}{row.reference&&" · "+row.reference}{row.utr&&" · UTR "+row.utr}</small>}</li>)}</ul></details></>}</section>;
 return compact?<section className="role-income-summary"><div className="role-summary-heading"><span className="role-summary-icon"><AppIcon name="pay"/></span><h2><UiText text={role==="MOTHER"?"Kitchen income":"Delivery income"}/></h2><button type="button" className="button button-small" onClick={()=>setRevision(n=>n+1)}><UiText text="Refresh income"/></button></div>{error&&<p role="status"><UiText text={error}/></p>}<div className="role-income-cards"><article><span><UiText text="Recorded earnings"/></span><strong>{data?incomeMoney(data.monthRecorded):"—"}</strong><small><UiText text="This month"/></small></article><article><span><UiText text="Pending earnings"/></span><strong>{data?incomeMoney(data.totals.pending):"—"}</strong><small>{word("Weekly review","साप्ताहिक समीक्षा","ସାପ୍ତାହିକ ସମୀକ୍ଷା")}</small></article><article><span><UiText text="Available for payout"/></span><strong>{data?incomeMoney(data.requestable):"—"}</strong><small><UiText text="Recorded ledger"/></small></article></div><a href="#partner-payouts" className="button button-small" onClick={()=>setPayoutOpen(true)}><UiText text={data?.payoutRequestBlocked?"Track payout":data&&data.requestable>=1?"Request payout":"Set up UPI / payouts"}/> →</a>{partnerWallet}{history}{payout}<CoinRewardsPanel/><details className="income-detail-disclosure"><summary><UiText text="View earnings & planning"/></summary>{detailed}</details></section>:<>{detailed}<CoinRewardsPanel/></>;
}
