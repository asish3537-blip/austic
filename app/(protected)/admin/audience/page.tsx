import Link from "next/link";
import {requireRole} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {offersEmailConsent,orderEmailConsent} from "@/lib/customer-email-kinds";
export const dynamic="force-dynamic";
export default async function Audience({searchParams}:{searchParams:Promise<{group?:string;page?:string}>}){
 await requireRole("ADMIN");
 const params=await searchParams;
 const base={role:"CUSTOMER",status:"ACTIVE",emailVerifiedAt:{not:null},email:{not:{endsWith:"@paustik.invalid"}}} as const;
 const opt={...base,notifications:{some:{kind:offersEmailConsent}}};
 const groups=[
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
 const list=await prisma.user.findMany({where:chosen.where,take:25,skip:25*(page-1),orderBy:[{createdAt:"desc"},{id:"asc"}],
   select:{name:true,status:true,createdAt:true,role:true,email:chosen.key==="offers"||chosen.key==="first",notifications:{where:{kind:{in:[offersEmailConsent,orderEmailConsent]}},select:{kind:true}}}});
 return <main className="console-page">
  <div className="console-page-head"><div><span className="eyebrow">Private · administrator access</span><h1>People & email preferences</h1></div></div>
  <p>Only verified active customers who opted in to offers show email addresses in the two offers views. Recheck consent before each campaign. Order updates, partner registration and email offers do not grant permission for ad uploads or WhatsApp promotions.</p>
  <div className="profit-tools">{groups.map((g,i)=><Link key={g.key} href={"?group="+g.key} aria-current={chosen.key===g.key?"page":undefined}>{g.title} · {counts[i]}</Link>)}</div>
  <section className="console-card"><h2>{chosen.title}</h2><p>Groups overlap. Partner counts include pending accounts. Internal placeholder emails are excluded.</p>
  {!list.length?<p>No matching accounts.</p>:<div className="console-table-wrap"><table className="console-table"><thead><tr><th>Name</th><th>Joined · IST</th><th>Status</th><th>Email offers</th><th>Order email</th></tr></thead>
  <tbody>{list.map((u,i)=><tr key={i}><td>{u.name}</td><td>{u.createdAt.toLocaleDateString("en-IN",{timeZone:"Asia/Kolkata"})}</td><td>{u.status}</td>
   <td>{u.role!=="CUSTOMER"?"—":u.notifications.some(n=>n.kind===offersEmailConsent)?(chosen.key==="offers"||chosen.key==="first"?u.email:"Opted in"):"Off"}</td>
   <td>{u.role!=="CUSTOMER"?"—":u.notifications.some(n=>n.kind===orderEmailConsent)?"On":"Off"}</td></tr>)}</tbody></table></div>}
   <nav className="profit-tools">{page>1&&<Link href={"?group="+chosen.key+"&page="+(page-1)}>← Previous</Link>}Page {page} of {pages}{page<pages&&<Link href={"?group="+chosen.key+"&page="+(page+1)}>Next →</Link>}</nav>
  </section>
 </main>
}