import {UiText} from "@/components/ui-language";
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
   {key:"customers",title:"Customer accounts",where:{role:"CUSTOMER" as const}},
   {key:"offers",title:"Email offers",where:opt},
   {key:"first",title:"Offers · no delivered order",where:{...opt,customerOrders:{none:{status:"DELIVERED" as const}}}},
   {key:"updates",title:"Order updates only",where:{...base,notifications:{some:{kind:orderEmailConsent},none:{kind:offersEmailConsent}}}},
   {key:"all",title:"Verified customers",where:base},
   {key:"mothers",title:"Mother Kitchens",where:{role:"MOTHER" as const,email:base.email}},
   {key:"riders",title:"ASAP riders",where:{role:"DELIVERY_AGENT" as const,email:base.email}}
 ];
 const chosen=groups.find(g=>g.key===params.group)??groups[1];
 const counts=await Promise.all(groups.map(g=>prisma.user.count({where:g.where})));
 const pages=Math.max(1,Math.ceil(counts[groups.indexOf(chosen)]/25));
 const page=Math.min(pages,Math.max(1,Math.floor(Number(params.page)||1)));
 const list=await prisma.user.findMany({where:chosen.where,take:25,skip:25*(page-1),orderBy:[{createdAt:"desc"},{id:"asc"}],
   select:{name:true,status:true,createdAt:true,role:true,email:["offers","first","customers"].includes(chosen.key),phone:chosen.key==="customers",phoneVerifiedAt:chosen.key==="customers",emailVerifiedAt:chosen.key==="customers",notifications:{where:{kind:{in:[offersEmailConsent,orderEmailConsent]}},select:{kind:true}}}});
 return <main className="console-page">
  <div className="console-page-head"><div><span className="eyebrow"><UiText text="Private · administrator access"/></span><h1><UiText text="People & email preferences"/></h1></div></div>
  <p><UiText text="Use customer contacts for service only. Offer email requires consent. SMS and WhatsApp marketing are off."/></p>
  <Link href="/admin/campaigns"><UiText text="Manage campaigns"/> →</Link>
  <div className="profit-tools">{groups.map((g,i)=><Link key={g.key} href={"?group="+g.key} aria-current={chosen.key===g.key?"page":undefined}><UiText text={g.title}/> · {counts[i]}</Link>)}</div>
  <section className="console-card"><h2><UiText text={chosen.title}/></h2><p><UiText text="Groups overlap. Offer counts include only active verified subscribers."/></p>
  {!list.length?<p><UiText text="No matching accounts."/></p>:<div className="console-table-wrap"><table className="console-table"><thead><tr><th><UiText text="Name"/></th><th><UiText text="Joined · IST"/></th><th><UiText text="Status"/></th><th><UiText text="Email offers"/></th><th><UiText text="Order email"/></th></tr></thead>
  <tbody>{list.map((u,i)=><tr key={i}><td>{u.name}{chosen.key==="customers"&&<details><summary><UiText text="Contact details"/></summary>
    <div>{u.email&&!u.email.endsWith("@paustik.invalid")?u.email:"—"} {u.email&&!u.emailVerifiedAt&&<UiText text="Unverified"/>}</div>
    <div>{u.phone||"—"} {u.phone&&!u.phoneVerifiedAt&&<UiText text="Unverified"/>}</div>
    </details>}</td><td>{u.createdAt.toLocaleDateString("en-IN",{timeZone:"Asia/Kolkata"})}</td><td><UiText text={u.status}/></td>
   <td>{u.role!=="CUSTOMER"?"—":u.notifications.some(n=>n.kind===offersEmailConsent)?(chosen.key==="first"||chosen.key==="offers"?u.email:<UiText text="Opted in"/>):<UiText text="Off"/>}</td>
   <td>{u.role!=="CUSTOMER"?"—":u.notifications.some(n=>n.kind===orderEmailConsent)?<UiText text="On"/>:<UiText text="Off"/>}</td></tr>)}</tbody></table></div>}
   <nav className="profit-tools">{page>1&&<Link href={"?group="+chosen.key+"&page="+(page-1)}><UiText text="← Previous"/></Link>}<UiText text="Page {page} of {pages}" values={{page,pages}}/>{page<pages&&<Link href={"?group="+chosen.key+"&page="+(page+1)}><UiText text="Next →"/></Link>}</nav>
  </section>
 </main>
}
