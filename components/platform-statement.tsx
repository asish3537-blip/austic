import {codProvider} from "@/lib/cod";
import Link from "next/link";
import {prisma} from "@/lib/prisma";
import {requireRole} from "@/lib/auth";
import {incomeMoney as money} from "@/lib/earnings-estimates";
import {AnnualResult} from "@/components/annual-result";

export async function PlatformStatement({year,days}:{year?:string;days:number}){
 await requireRole("ADMIN");
 const now=new Date(),india=new Date(now.getTime()+19800000);
 const fy=india.getUTCFullYear()-(india.getUTCMonth()<3?1:0);
 const y=Number(year)===fy-1?fy-1:fy;
 const period={gte:new Date(y+"-04-01T00:00:00+05:30"),lt:y===fy?now:new Date((y+1)+"-04-01T00:00:00+05:30")};
 const where={createdAt:period,currency:"INR",order:{orderNumber:{not:{startsWith:"TEST-LIFE-"}},customer:{email:{not:{endsWith:"@paustik.invalid"}}}}};
 const [rows,partners,cash,cod,live]=await Promise.all([
  prisma.paymentLedgerEntry.groupBy({by:["category"],where,_sum:{amount:true},_count:{_all:true}}),
  prisma.earning.groupBy({by:["beneficiaryRole","status"],where,_sum:{netAmount:true}}),
  prisma.asapShipment.aggregate({where:{cashReceivedAt:period,status:"DELIVERED",sender:{email:{not:{endsWith:"@paustik.invalid"}}}},_sum:{payoutRupees:true},_count:{_all:true}}),
  prisma.paymentLedgerEntry.aggregate({where:{...where,category:"CUSTOMER_CHARGE",payment:{provider:codProvider,status:"CAPTURED",currency:"INR"},
    order:{...where.order,status:"DELIVERED",paymentStatus:"CAPTURED"}},_sum:{amount:true},_count:{_all:true}}),
  prisma.paymentLedgerEntry.findMany({
    where:{...where,category:{in:["CUSTOMER_CHARGE","PLATFORM_FEE"]},
     order:{...where.order,status:"DELIVERED",paymentStatus:"CAPTURED",ledgerEntries:{none:{category:"REFUND"}}},
     payment:{provider:"razorpay",currency:"INR",status:"CAPTURED",providerPaymentId:{startsWith:"pay_"},
       idempotencyKey:{startsWith:"razorpay:live:order_"},capturedAt:{not:null},refundedAt:null}},
    select:{amount:true,category:true,createdAt:true}
  })
 ]);
 const months=new Map<string,{fees:number;charges:number}>();
 for(const r of live){
  const month=new Date(r.createdAt.getTime()+19800000).toISOString().slice(0,7);
  const entry=months.get(month)??{fees:0,charges:0};
  entry[r.category==="PLATFORM_FEE"?"fees":"charges"]+=Math.round(Number(r.amount)*100);
  months.set(month,entry);
 }
 const entries=Array.from(months).sort(([a],[b])=>b.localeCompare(a));
 const fees=entries.reduce((sum,[,row])=>sum+row.fees,0)/100;
 const receipts=entries.reduce((sum,[,row])=>sum+row.charges,0)/100;
 return <section id="statement" className="console-card"><h2>Annual statement · INR</h2>
  <div className="profit-tools">{[fy,fy-1].map(n=><Link key={n} aria-current={n===y?"page":undefined} href={"?days="+days+"&fy="+n+"#statement"}>{n}–{n+1}</Link>)}</div>
  <p>1 April {y} to {y===fy?"today":"31 March "+(y+1)} · IST. Posting dates, excluding TEST-LIFE orders and placeholder customers. Reconcile any manual or practice entries before reporting.</p>
  <div className="profit-report"><b>Live Razorpay receipts {money(receipts)} · Recorded platform fees {money(fees)}</b><p>ASAP · {cash._count._all} completed cash handovers · rider payout amounts {money(cash._sum.payoutRupees??0)}. Kept separate from platform income.</p></div>
  <p><b>Meal and product cash received · {money(Number(cod._sum.amount??0))}</b> across {cod._count._all} deliveries. Rider collections require separate deposit reconciliation. Excluded from Razorpay receipts and platform income.</p>
  <p>Only ledger lines linked to live Razorpay captures on delivered orders, excluding recorded refunds. Receipts include partner amounts. Zero fees can mean no separate fee was posted. Reconcile with provider statements.</p>
  {entries.length>0&&<div className="console-table-wrap" role="region" aria-label="Monthly receipts and fees" tabIndex={0}><table className="console-table"><thead><tr><th>Month · IST</th><th>Receipts</th><th>Paustik fees</th></tr></thead><tbody>{entries.map(([month,r])=><tr key={month}><td>{month}</td><td>{money(r.charges/100)}</td><td>{money(r.fees/100)}</td></tr>)}</tbody></table></div>}
  <h3>All ledger sources · may include test records</h3>{!rows.length?<p>No entries in this period.</p>:<div className="console-table-wrap" role="region" aria-label="Ledger sources" tabIndex={0}><table className="console-table"><thead><tr><th>Category</th><th>Entries</th><th>Recorded</th></tr></thead><tbody>{rows.map(r=><tr key={r.category}><td>{r.category.replaceAll("_"," ")}</td><td>{r._count._all}</td><td>{money(Number(r._sum.amount))}</td></tr>)}</tbody></table></div>}
  <h3>Partner earnings by status</h3>{!partners.length&&<p>No partner earnings recorded.</p>}{partners.map(r=><p key={r.beneficiaryRole+r.status}>{r.beneficiaryRole==="MOTHER"?"Paustik Kitchen":r.beneficiaryRole==="DELIVERY_AGENT"?"ASAP Delivery":r.beneficiaryRole} · {r.status} · {money(Number(r._sum.netAmount))}</p>)}
  <AnnualResult key={y} fees={fees}/>
 </section>
}