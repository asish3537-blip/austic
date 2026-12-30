import Link from "next/link";
import {requireRole} from "@/lib/auth";
import {kitchenTips} from "@/lib/kitchen-tips";
import {manualConfig} from "@/lib/manual-upi";

export const dynamic="force-dynamic";
const checks=[
 ["Visa debit","₹10"],["Mastercard credit","₹10"],["ICICI netbanking","₹10"],
 ["HDFC netbanking","₹10"],["SBI netbanking","₹10"],["Mother Kitchen tip","₹20"]
] as const;

export default async function PaymentVerification(){
 await requireRole("ADMIN");
 const manual=manualConfig();
 return <main className="console-page">
  <div className="console-page-head">
   <div><span className="eyebrow">Razorpay Test Mode · 30 December 2026</span>
    <h1>Payment verification</h1><p>Saved results from isolated checkout. These transactions do not affect sales or bank settlements.</p>
   </div>
   <Link className="button button-light" href="/admin/payment-setup">Payment settings</Link>
  </div>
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
