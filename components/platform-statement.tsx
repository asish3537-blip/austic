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
 const [rows,partners,cash]=await Promise.all([
  prisma.paymentLedgerEntry.groupBy({by:["category"],where,_sum:{amount:true},_count:{_all:true}}),
  prisma.earning.groupBy({by:["beneficiaryRole","status"],where,_sum:{netAmount:true}}),
  prisma.asapShipment.aggregate({where:{cashReceivedAt:period,status:"DELIVERED",sender:{email:{not:{endsWith:"@paustik.invalid"}}}},_sum:{payoutRupees:true},_count:{_all:true}})
 ]);
 const fees=Number(rows.find(r=>r.category==="PLATFORM_FEE")?._sum.amount??0);
 return <section id="statement" className="console-card"><h2>Annual statement · INR</h2>
  <div className="profit-tools">{[fy,fy-1].map(n=><Link key={n} aria-current={n===y?"page":undefined} href={"?days="+days+"&fy="+n+"#statement"}>{n}–{n+1}</Link>)}</div>
  <p>1 April {y} to {y===fy?"today":"31 March "+(y+1)} · IST. Posting dates, excluding TEST-LIFE orders and placeholder customers. Reconcile any manual or practice entries before reporting.</p>
  <div className="profit-report"><b>Recorded platform fees {money(fees)}</b><p>ASAP · {cash._count._all} completed cash handovers · rider payout amounts {money(cash._sum.payoutRupees??0)}. Kept separate from platform income.</p></div>
  <h3>Platform ledger</h3>{!rows.length?<p>No entries in this period.</p>:<table className="console-table"><thead><tr><th>Category</th><th>Entries</th><th>Recorded</th></tr></thead><tbody>{rows.map(r=><tr key={r.category}><td>{r.category.replaceAll("_"," ")}</td><td>{r._count._all}</td><td>{money(Number(r._sum.amount))}</td></tr>)}</tbody></table>}
  <h3>Partner earnings by status</h3>{!partners.length&&<p>No partner earnings recorded.</p>}{partners.map(r=><p key={r.beneficiaryRole+r.status}>{r.beneficiaryRole==="MOTHER"?"Paustik Mother Kitchen":r.beneficiaryRole==="DELIVERY_AGENT"?"ASAP Delivery":r.beneficiaryRole} · {r.status} · {money(Number(r._sum.netAmount))}</p>)}
  <AnnualResult key={y} fees={fees}/>
 </section>
}