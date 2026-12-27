import Link from "next/link";
import {UiText,UiDate} from "@/components/ui-language";
import {prisma} from "@/lib/prisma";
import {isLocalAuthMode} from "@/lib/local-auth-mode";
export function WorkspaceFeedbackLink(){
 return <section className="pk-workspace-feedback"><div><h2><UiText text="Feedback"/></h2><p><UiText text="Tell us how Paustik can improve."/></p></div><Link className="button button-quiet" href="/feedback"><UiText text="Share feedback"/> →</Link></section>;
}
export async function PartnerFeedback({userId,role}:{userId:string;role:"MOTHER"|"DELIVERY_AGENT"}){
 if(isLocalAuthMode())return <WorkspaceFeedbackLink/>;
 const score=role==="MOTHER"?"mealScore":"deliveryScore";
 const rows=await prisma.rating.findMany({where:{subjectId:userId,[score]:{not:null},order:{status:"DELIVERED"}},orderBy:{createdAt:"desc"},take:10,select:{id:true,mealScore:true,deliveryScore:true,comment:true,createdAt:true,order:{select:{items:{select:{mealName:true}}}}}}).catch(()=>null);
 if(!rows)return <section className="pk-partner-feedback"><h2><UiText text="Customer feedback"/></h2><p><UiText text="Feedback could not load. Please try again later."/></p><WorkspaceFeedbackLink/></section>;
 return <section className="pk-partner-feedback"><h2><UiText text="Customer feedback"/></h2>{rows.length?<ul className="pk-favourite-list">{rows.map(row=><li key={row.id}><div><strong>{row.order.items.map(i=>i.mealName).join(", ")||"Paustik order"}</strong><small><UiDate value={row.createdAt.toISOString()} dateOnly/></small>{row.comment&&<p>{row.comment}</p>}</div><span className="pk-feedback-score">★ {row[score]}/5</span></li>)}</ul>:<p><UiText text="Customer feedback will appear after completed orders are rated."/></p>}<WorkspaceFeedbackLink/></section>;
}
