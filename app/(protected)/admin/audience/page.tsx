import {contactKey,subscriberWhere} from "@/lib/campaign-contacts";
import {startOfIndiaDay,lastSignIn,summarizeActivity} from "@/lib/audience-activity";
import styles from "./audience.module.css";
import {UiText} from "@/components/ui-language";
import Link from "next/link";
import {requireRole} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {offersEmailConsent,orderEmailConsent} from "@/lib/customer-email-kinds";
const timeZone="Asia/Kolkata";
function timestamp(date:Date|null){
 if(!date)return <UiText text="Not recorded"/>;
 return <time dateTime={date.toISOString()}>{date.toLocaleDateString("en-GB",{timeZone})}<small>{date.toLocaleTimeString("en-GB",{timeZone,hour:"2-digit",minute:"2-digit"})}</small></time>;
}
export const dynamic="force-dynamic";
export default async function Audience({searchParams}:{searchParams:Promise<{group?:string;page?:string}>}){
 await requireRole("ADMIN");
 const params=await searchParams;
 const base={role:"CUSTOMER",status:"ACTIVE",emailVerifiedAt:{not:null},email:{not:{endsWith:"@paustik.invalid"}}} as const;
 const opt=subscriberWhere;
 const groups=[
   {key:"customers",title:"Customer accounts",where:{role:"CUSTOMER" as const}},
   {key:"today",title:"New today",where:{role:"CUSTOMER" as const,createdAt:{gte:startOfIndiaDay(new Date())}}},
   {key:"offers",title:"Email offers",where:opt},
   {key:"first",title:"Offers · no delivered order",where:{...opt,customerOrders:{none:{status:"DELIVERED" as const}}}},
   {key:"updates",title:"Order updates only",where:{...base,notifications:{some:{kind:orderEmailConsent},none:{kind:offersEmailConsent}}}},
   {key:"all",title:"Verified customers",where:base},
   {key:"mothers",title:"Mother Kitchens",where:{role:"MOTHER" as const,email:base.email}},
   {key:"riders",title:"ASAP riders",where:{role:"DELIVERY_AGENT" as const,email:base.email}}
 ];
 const chosen=groups.find(g=>g.key===params.group)??groups[0];
 const counts=await Promise.all(groups.map(g=>prisma.user.count({where:g.where})));
 const pages=Math.max(1,Math.ceil(counts[groups.indexOf(chosen)]/25));
 const page=Math.min(pages,Math.max(1,Math.floor(Number(params.page)||1)));
 const customers=chosen.key!=="mothers"&&chosen.key!=="riders";
 const list=await prisma.user.findMany({
   where:chosen.where,take:25,skip:25*(page-1),orderBy:[{createdAt:"desc"},{id:"asc"}],
   select:{id:true,name:true,status:true,createdAt:true,role:true,lastLoginAt:true,
    authSessions:{orderBy:{createdAt:"desc"},take:1,select:{createdAt:true}},
    addresses:["customers","today","all"].includes(chosen.key)?{where:{isDefault:true},orderBy:{updatedAt:"desc"},take:1,select:{phone:true}}:false,
    email:customers,phone:customers,phoneVerifiedAt:customers,emailVerifiedAt:customers,
    notifications:{where:{kind:{in:[offersEmailConsent,orderEmailConsent]}},select:{kind:true}}}
 });
 const rows=customers&&list.length?await prisma.order.groupBy({
   by:["customerId","status"],_count:{_all:true},
   where:{customerId:{in:list.map(u=>u.id)},payments:{none:{OR:[
     {provider:"mock"},{idempotencyKey:{startsWith:"razorpay:test:"}},
     {idempotencyKey:{startsWith:"razorpay:order_"}}
   ]}}}
 }):[];
 const activity=summarizeActivity(rows);
 const headers=customers?["Name","Email","Phone","Joined · IST","Last sign-in · IST","Orders","Email offers","Order email"]:["Name","Joined · IST","Last sign-in · IST"];
 return <main className="console-page">
  <div className="console-page-head"><div><span className="eyebrow"><UiText text="Private · administrator access"/></span><h1><UiText text="People & email preferences"/></h1></div></div>
  <p><UiText text="Use customer contacts for service only. Offer email requires consent. SMS and WhatsApp marketing are off."/></p>
  <Link href="/admin/campaigns"><UiText text="Manage campaigns"/> →</Link>
  <div className="profit-tools">{groups.map((g,i)=><Link key={g.key} href={"?group="+g.key} aria-current={chosen.key===g.key?"page":undefined}><UiText text={g.title}/> · {counts[i]}</Link>)}</div>
  <section className="console-card"><h2><UiText text={chosen.title}/></h2><p><UiText text="Groups overlap. Offer counts include only active verified subscribers."/></p>
  {customers&&<p><UiText text="Newest first. Orders include cancellations. Delivered is shown separately. Practice and known test payments are excluded."/></p>}
  {!list.length?<p><UiText text="No matching accounts."/></p>:<div className={styles.frame}>
   <table><thead><tr>{headers.map(label=><th scope="col" key={label}><UiText text={label}/></th>)}</tr></thead>
   <tbody>{list.map(u=>{
     const orders=activity.get(u.id);
     const email=u.email&&!u.email.toLowerCase().endsWith("@paustik.invalid")?u.email:null;
     const contact=u.phone||u.addresses?.[0]?.phone;
     const offers=u.notifications.some(n=>n.kind===offersEmailConsent);
     const updates=u.notifications.some(n=>n.kind===orderEmailConsent);
     return <tr key={u.id}>
      <td><span><UiText text="Name"/></span>{u.name}<details><summary>Contact ID</summary><code style={{userSelect:"all",overflowWrap:"anywhere"}}>{contactKey(u.id)}</code></details><small><UiText text={u.status}/></small></td>
      {customers&&<>
       <td className={styles.email}><span><UiText text="Email"/></span>{email??"—"}{email&&!u.emailVerifiedAt&&<small><UiText text="Unverified"/></small>}</td>
       <td className={styles.phone}><span><UiText text="Phone"/></span>{contact||"—"}{contact&&!u.phone?<small><UiText text="Delivery contact only"/></small>:u.phone&&!u.phoneVerifiedAt?<small><UiText text="Unverified"/></small>:null}</td>
      </>}
      <td><span><UiText text="Joined · IST"/></span>{timestamp(u.createdAt)}</td>
      <td><span><UiText text="Last sign-in · IST"/></span>{timestamp(lastSignIn(u.lastLoginAt,u.authSessions[0]?.createdAt))}</td>
      {customers&&<>
       <td><span><UiText text="Orders"/></span>{orders?<><strong><UiText text="{count} placed" values={{count:orders.placed}}/></strong><small><UiText text="{count} delivered" values={{count:orders.delivered}}/></small></>:<UiText text="No orders"/>}</td>
       <td><span><UiText text="Email offers"/></span><UiText text={offers?"Opted in":"Off"}/></td>
       <td><span><UiText text="Order email"/></span><UiText text={updates?"On":"Off"}/></td>
      </>}
     </tr>;
   })}</tbody></table></div>}
   <nav className="profit-tools">{page>1&&<Link href={"?group="+chosen.key+"&page="+(page-1)}><UiText text="← Previous"/></Link>}<UiText text="Page {page} of {pages}" values={{page,pages}}/>{page<pages&&<Link href={"?group="+chosen.key+"&page="+(page+1)}><UiText text="Next →"/></Link>}</nav>
  </section>
 </main>
}
