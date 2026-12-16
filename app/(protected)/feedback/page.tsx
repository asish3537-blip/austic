import Link from "next/link";
import {redirect} from "next/navigation";
import {requireAuthenticatedUser,roleHome} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {FeedbackForm} from "@/components/app-feedback";

export default async function Feedback(){
  const user=await requireAuthenticatedUser();
  if(user.status!=="ACTIVE")redirect("/account/pending");
  const reports=user.role==="ADMIN"?await prisma.complaint.findMany({
    where:{category:{startsWith:"App feedback · "}},orderBy:{createdAt:"desc"},take:50,
    select:{id:true,category:true,createdAt:true,description:true,status:true}
  }):null;
  return <main className="dashboard-shell feedback-page">
    <Link href={roleHome(user)} className="text-link">← Back to app</Link>
    <h1>App feedback</h1>
    {reports?<><p>Latest 50 submissions · Manage follow-up in the support queue.</p>
      {!reports.length&&<p>No app feedback yet.</p>}
      {reports.map(r=><article key={r.id} className="asap-info"><small>{r.createdAt.toLocaleDateString("en-IN",{timeZone:"Asia/Kolkata"})} · {r.status}</small><h2>{r.category.slice(15)}</h2><p>{r.description}</p></article>)}
    </>:<FeedbackForm/>}
  </main>;
}