import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { indiaDate } from "@/lib/service-windows";

const labels:Record<string,string>={search:"Search",instagram:"Instagram",facebook:"Facebook",youtube:"YouTube",whatsapp:"WhatsApp",email:"Email",direct:"Direct / unknown",referral:"Other referral"};

export async function AdminGrowthReport({since,now}:{since:Date;now:Date}){
  const period={gte:since,lte:now};
  const realUser={email:{not:{endsWith:"@paustik.invalid"}}};
  const counts = await Promise.all([
      prisma.growthDailyEvent.groupBy({by:["channel","event"],where:{day:{gte:new Date(indiaDate(since)+"T00:00:00.000Z"),lte:new Date(indiaDate(now)+"T00:00:00.000Z")}},_sum:{total:true}}),
      prisma.order.groupBy({by:["customerId"],where:{status:"DELIVERED",orderedAt:period,orderNumber:{not:{startsWith:"TEST-LIFE-"}},customer:realUser}}),
      prisma.motherProfile.count({where:{approvedAt:period,user:realUser}}),
      prisma.deliveryAgentProfile.count({where:{approvedAt:period,user:realUser}}),
      prisma.delivery.groupBy({by:["agentId"],where:{status:"DELIVERED",deliveredAt:period,agentId:{not:null},agent:{user:realUser},order:{orderNumber:{not:{startsWith:"TEST-LIFE-"}}}}}),
  ]).catch(() => null);
  if (!counts) {
    return <section className="console-card" id="growth"><h2>Website and app growth</h2><p role="status">Growth counts are temporarily unavailable.</p></section>;
  }
  const [events,customers,kitchens,riders,deliveries] = counts;
    const channels=[...new Set(events.map(row=>row.channel))];
    const total=(event:string)=>events.filter(row=>row.event===event).reduce((sum,row)=>sum+(row._sum.total??0),0);
    return <section className="console-card" id="growth">
      <h2>Website and app growth</h2>
      <p>Counts start when measurement goes live. Visits are browser sessions and may include repeat visitors.</p>
      <div className="console-table-wrap"><table className="console-table">
        <thead><tr><th scope="col">Source</th><th scope="col">Visits</th><th scope="col">Android download clicks</th><th scope="col">Web app installs reported by the browser</th></tr></thead>
        <tbody>{channels.map(channel=><tr key={channel}><th scope="row">{labels[channel]??"Other"}</th>{["visit","download_click","pwa_install"].map(event=><td key={event}>{events.find(row=>row.channel===channel&&row.event===event)?._sum.total??0}</td>)}</tr>)}
        <tr><th scope="row">Total</th><td>{total("visit")}</td><td>{total("download_click")}</td><td>{total("pwa_install")}</td></tr></tbody>
      </table></div>
      <p>Download clicks do not establish an Android installation. Browser-reported installs are available only on supported browsers.</p>
      <h3>Marketplace outcomes in this period</h3>
      <ul><li>{customers.length} customers with delivered orders placed in the period</li><li>{kitchens} kitchen approvals</li><li>{riders} rider approvals</li><li>{deliveries.length} riders who completed meal or product deliveries</li></ul>
      <p>Marketplace outcomes are totals across all sources. They aren’t linked to individual visitors.</p>
      <Link href="/admin/campaigns#campaign-links">Use campaign links →</Link>
    </section>;
}
