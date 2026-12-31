import Link from "next/link";
import {requireRole} from "@/lib/auth";
import {kitchenTips} from "@/lib/kitchen-tips";
import {manualConfig} from "@/lib/manual-upi";
import {liveFinanceVerification} from "@/lib/live-finance-verification";

export const dynamic="force-dynamic";
const checks=[
 ["Visa debit","₹10"],["Mastercard credit","₹10"],["ICICI netbanking","₹10"],
 ["HDFC netbanking","₹10"],["SBI netbanking","₹10"],["Mother Kitchen tip","₹20"]
] as const;

export default async function PaymentVerification(){
 await requireRole("ADMIN");
 const manual=manualConfig();
 const {settings,payments,payouts,checkedAt}=await liveFinanceVerification();
 const money=(value:string)=>"₹"+Number(value).toLocaleString("en-IN",{minimumFractionDigits:2,maximumFractionDigits:2});
 return <main className="console-page">
  <div className="console-page-head">
   <div><span className="eyebrow">Live ledger and isolated test evidence</span>
    <h1>Payment verification</h1><p>Monitor recorded live captures, payout allocations and saved sandbox evidence. This view does not submit payments or transfers.</p>
   </div>
   <Link className="button button-light" href="/admin/payment-setup">Payment settings</Link>
  </div>
  <section className="console-card">
   <h2>Production financial verification</h2>
   <p>{checkedAt?"Checked "+new Date(checkedAt).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})+" IST":"Live ledger check unavailable. Refresh before approving financial activity."}</p>
   <div className="console-metrics" aria-label="Live financial totals">
    <article><span>Live capture allocations</span><strong>{payments?.count??"Unavailable"}</strong></article>
    <article><span>Recorded gross captures</span><strong>{payments?money(payments.gross):"Unavailable"}</strong></article>
    <article><span>Capture ledger exceptions</span><strong>{payments?.unmatched??"Unavailable"}</strong></article>
    <article><span>Pending partner payouts</span><strong>{payouts?money(payouts.pendingAmount):"Unavailable"}</strong></article>
   </div>
   {payouts&&<div className="console-table-wrap"><table className="console-table">
    <thead><tr><th scope="col">Payout check</th><th scope="col">Records</th><th scope="col">Needs review</th></tr></thead>
    <tbody>
     <tr><td>Pending allocation and destination</td><td>{payouts.pending}</td><td>{payouts.allocationIssues}</td></tr>
     <tr><td>Manual UPI paid / matching receipt</td><td>{payouts.manualPaid}</td><td>{payouts.manualReceiptIssues}</td></tr>
     <tr><td>Provider paid / recorded UTR</td><td>{payouts.providerPaid}</td><td>{payouts.providerReceiptIssues}</td></tr>
    </tbody>
   </table></div>}
   <p>Live merchant key: {settings.checkoutLive?"configured":"not configured"} · standard webhook: {settings.standardWebhook?"secret configured":"missing"} · weekly webhook: {settings.weeklyWebhook?"secret configured":"missing"}.</p>
   <p>Automated RazorpayX: {settings.transferEnabled?"enabled with configured gates":"disabled"} · manual UPI: {settings.manualEnabled?"configured":"disabled"}.</p>
   <p>These are database and configuration checks. Gross captures are not bank settlements. Confirm the actual bank debit, destination and UTR before marking a payout paid. Zero recorded receipts does not establish successful transfers.</p>
   <Link className="console-text-link" href="/admin/earnings#weekly-payouts">Review weekly payouts →</Link>
  </section>
  <h2>Sandbox evidence · 30 December 2026</h2>
  <section className="console-metrics" aria-label="Sandbox totals">
   <article><span>Verified payments</span><strong>{checks.length}</strong></article>
   <article><span>Captured</span><strong>₹70</strong></article>
   <article><span>Refunded</span><strong>₹70</strong></article>
   <article><span>Outstanding</span><strong>₹0</strong></article>
  </section>
  <section className="console-card">
   <h2>Card, bank and tip checks</h2>
   <div className="console-table-wrap"><table className="console-table">
    <thead><tr><th scope="col">Payment</th><th scope="col">Captured</th><th scope="col">Refund</th></tr></thead>
    <tbody>{checks.map(([name,amount])=><tr key={name}><th scope="row">{name}</th><td>{amount}</td><td>Processed in full</td></tr>)}</tbody>
   </table></div>
   <p>All six checkout signatures passed. One HDFC attempt was cancelled after the simulator imposed a rate limit. The retry succeeded.</p>
  </section>
  <section className="console-card">
   <h2>Mother Kitchen tips</h2>
   <p>The ₹20 test allocated ₹18 to the kitchen and ₹2 to Paustik. The full refund left the meal order unchanged. The receipt test simulated a no-debit result. No partner received money.</p>
   <p>Signed capture and refund replays passed. Direct delivery from Razorpay to the protected tip test endpoint was not verified in this run.</p>
  </section>
  <section className="console-card">
   <h2>Current settings</h2>
   <p>Kitchen tip collection is {kitchenTips.collectionEnabled()?"enabled":"off"}.</p>
   <p>{manual?`Manual UPI · ₹${(manual.limit/100).toLocaleString("en-IN")} per weekly request`:"Manual UPI is off."}</p>
   <Link className="console-text-link" href="/admin/earnings#weekly-payouts">Review weekly payouts →</Link>
  </section>
 </main>;
}
