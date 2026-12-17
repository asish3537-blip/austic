import Link from "next/link";
import {requireRole} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {contactKey} from "@/lib/campaign-contacts";
export const dynamic="force-dynamic";
export default async function Support({searchParams}:{searchParams:Promise<{page?:string}>}){
 await requireRole("ADMIN");
 const page=Math.min(10000,Math.max(1,Math.floor(Number((await searchParams).page)||1)));
 const rows=await prisma.complaint.findMany({where:{NOT:{category:{startsWith:"App feedback · "}}},
   orderBy:[{createdAt:"desc"},{id:"desc"}],skip:(page-1)*20,take:21,
   select:{id:true,category:true,status:true,userId:true,user:{select:{name:true,role:true}},order:{select:{orderNumber:true}},
    createdAt:true,description:true,resolution:true}});
 return <main className="console-page"><h1>Support history</h1>
 <p>Saved requests and resolutions. <Link href="/feedback">View app feedback →</Link></p>
 {!rows.length&&<p>No requests on this page.</p>}
 {rows.slice(0,20).map(r=><details className="console-card" key={r.id}>
  <summary>{r.user.name} · {r.category} · {r.status.replaceAll("_"," ")} · {r.createdAt.toLocaleDateString("en-IN",{timeZone:"Asia/Kolkata"})}</summary>
  <small>{r.user.role} · {r.order?.orderNumber} · {contactKey(r.userId)}</small>
  <p style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{r.description}</p>
  {r.resolution&&<p><strong>Resolution</strong> {r.resolution}</p>}
 </details>)}
 <div className="profit-tools">{page>1&&<Link href={"?page="+(page-1)}>Previous</Link>}{rows.length>20&&<Link href={"?page="+(page+1)}>Next</Link>}</div></main>
}
