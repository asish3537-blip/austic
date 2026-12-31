import {CustomerAppRating} from "./customer-app-rating";
import {ShareCoins} from "./invite-coins";
import {rewardsEnabled} from "@/lib/coin-rewards-policy";
import Link from "next/link";
import {UiText,UiDate} from "@/components/ui-language";
import {prisma} from "@/lib/prisma";
import {ApprovedTestimonials} from "@/components/approved-testimonials";
import {customerFeedbackSummary} from "@/lib/customer-feedback-summary";
import { DEMO_MARKET_PREFIX } from "@/lib/demo-economics";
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


export async function CustomerFeedbackSection(){
 const rows=isLocalAuthMode()?[]:await prisma.rating.findMany({
  where:{author:{role:"CUSTOMER",status:"ACTIVE",pilotWorkspace:null,email:{not:{endsWith:"@paustik.invalid"}}},order:{status:"DELIVERED",NOT:[{orderNumber:{startsWith:"TEST-"}},{orderNumber:{startsWith:DEMO_MARKET_PREFIX}}]},OR:[{mealScore:{gte:1,lte:5}},{deliveryScore:{gte:1,lte:5}}]},
  select:{orderId:true,authorId:true,mealScore:true,deliveryScore:true,order:{select:{customerId:true}}},
  orderBy:{createdAt:"desc"},take:100
 }).catch(()=>[]);
 const ratings=customerFeedbackSummary(rows);
 return <section id="customer-feedback" className="pk-customer-feedback" aria-labelledby="pk-customer-feedback-title">
   <div className="pk-feedback-heading"><div><h2 id="pk-customer-feedback-title"><UiText text="Customer feedback"/></h2><p><UiText text="Ratings from completed orders"/></p></div><Link className="button button-quiet" href="/feedback"><UiText text="Share feedback"/> →</Link></div>
   {(ratings.food||ratings.delivery)?<div className="pk-feedback-ratings">{([["Food rating",ratings.food],["Delivery rating",ratings.delivery]] as const).map(([label,value])=>value&&<div key={label}><small><UiText text={label}/></small><strong aria-label={value.average.toFixed(1)+" out of 5"}>★ {value.average.toFixed(1)} / 5</strong><span><UiText text="{count} ratings" values={{count:value.count}}/></span></div>)}</div>:<p><UiText text="Ratings will appear as more customers rate their completed orders."/></p>}
   <CustomerAppRating/>
   <ApprovedTestimonials compact/>
   {rewardsEnabled()&&process.env.PAUSTIK_INVITES_DISABLED!=="true"&&<ShareCoins/>}
 </section>;
}
