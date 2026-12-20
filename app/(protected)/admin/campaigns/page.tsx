import {requireRole} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {emailConfig} from "@/lib/email";
import {deliveryStages,promoText} from "@/lib/delivery-promos";
import {CampaignControls} from "@/components/campaign-controls";
import Link from "next/link";

export default async function Campaigns(){
 await requireRole("ADMIN");
 const rows=await prisma.coupon.findMany({where:{kind:{in:deliveryStages}},orderBy:{startsAt:"desc"},include:{_count:{select:{redemptions:true}}}});
 const latest=await prisma.adminActivityLog.findMany({where:{entityType:"Campaign",entityId:{in:rows.map(c=>c.id)}},orderBy:{createdAt:"desc"},distinct:["entityId"],select:{entityId:true,action:true}});
 const totals=await prisma.couponRedemption.groupBy({by:["couponId"],where:{couponId:{in:rows.map(c=>c.id)}},_sum:{amount:true}});
 return <main className="console-page"><h1>Delivery campaigns</h1>
 <section className="console-card" id="campaign-links"><h2>Campaign links</h2>
   <p>Copy a link for each audience. Use Analytics to compare visit and download activity by channel.</p>
   {[["Customers","/browse"],["Mother Kitchens","/join/mother"],["Delivery partners","/join/delivery"],["Android downloads","/install"]].map(([label,path])=><div key={path}><h3>{label}</h3>
     {["instagram","facebook","youtube","whatsapp","email"].map(channel=><label key={channel} className="console-campaign-link">{channel}<input readOnly aria-label={label+" via "+channel} value={"https://paustik.in"+path+"?utm_source="+channel} /></label>)}
   </div>)}
   <Link href="/admin/analytics#growth">View growth analytics →</Link>
 </section>
 <section className="console-card"><h2>First delivery · already included</h2><p>Checkout waives the first delivery in a new customer’s first eligible order. Later vouchers count prior orders excluding cancellations and failures. Multi-day bookings can create several orders. One code per checkout, once per customer, applied to the delivery fees in the eligible checkout. Standalone ASAP and school requests are separate.</p>
 <Link href="/admin/analytics#profitability">Model a discount as platform promotion →</Link></section>
 <section className="console-card"><h2>Email subscribers</h2>
 <p>Only active, verified customers who opted in to email offers are included. Use contact_id as the matching key in your campaign tool. Download a fresh list before each send and suppress contacts who have opted out.</p>
 <div className="profit-tools"><Link href="/admin/audience?group=offers">Review subscribers →</Link>
 <form method="post" action="/api/admin/subscribers"><button type="submit" className="button">Download subscriber CSV</button></form></div></section>
 <section className="console-card"><h2>Create a delivery voucher</h2><CampaignControls/>
 <p>Only published campaigns appear on the customer home screen. Optional email uses the same headline and terms below, with a Paustik link and preference settings. Email configuration {emailConfig()?"present · inbox delivery unverified":"missing"}. SMS is off.</p></section>
 {rows.map(c=><section key={c.id} className="console-card"><h2>{c.code} · {c.endsAt<=new Date()?"Expired":c.isActive?"Published":"Inactive"}</h2>
 <p>{promoText(c)}</p><p>{c._count.redemptions} of {c.usageLimit} used · redeemed ₹{Number(totals.find(t=>t.couponId===c.id)?._sum.amount??0)} · maximum exposure ₹{Number(c.maximumDiscount)*c.usageLimit}</p>
 <p>Email {c.isActive&&latest.find(x=>x.entityId===c.id)?.action==="PUBLISH_EMAIL"&&c.endsAt>new Date()?"enabled for opted-in customers":"off"}</p>
 {c.endsAt>new Date()&&<CampaignControls key={String(c.isActive)} id={c.id} active={c.isActive}/>}</section>)}
 </main>
}