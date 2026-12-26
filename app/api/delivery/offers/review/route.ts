import {NextResponse} from "next/server";
import {z} from "zod";
import {getCurrentUser} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {rejectCrossOrigin} from "@/lib/http";
import {lockCourier} from "@/lib/delivery-batches";
import {courierCovers} from "@/lib/courier-area";
import {partnerPlanScope} from "@/lib/plan-alerts";
import {fulfilmentFilter} from "@/lib/cod";
import {releaseAuditPrefix} from "@/lib/delivery-release-policy";
import {linkedOrderParties} from "@/lib/workspace-order-eligibility";

async function review(orderId?:string){
 const user=await getCurrentUser();
 if(user?.role!=="DELIVERY_AGENT"||user.status!=="ACTIVE")return NextResponse.json({error:"Sign in as a rider."},{status:403});
 return prisma.$transaction(async tx=>{
  const agent=await tx.deliveryAgentProfile.findFirst({where:{userId:user.id,verificationStatus:"APPROVED",isAvailable:true}});
  if(!agent)return NextResponse.json({error:"Go online to review offers."},{status:409});
  if(orderId)await lockCourier(tx,agent.id);
  const now=new Date();
  const skipped=await tx.courierOfferDecline.findMany({
   where:{agentId:agent.id,orderId,declinedAt:{gte:new Date(now.getTime()-7*86400000)}},
   orderBy:{declinedAt:"desc"},take:30,select:{orderId:true,declinedAt:true,order:{select:{delivery:{select:{agentId:true}}}}}
  });
  const parties=await linkedOrderParties(user.id,tx);
  const eligible=await tx.order.findMany({where:{
   id:{in:skipped.map(d=>d.orderId)},...parties.orderFilter,...fulfilmentFilter,
   orderNumber:{not:{startsWith:"TEST-LIFE-"}},bulkDeliveryRequest:null,
   scheduledFor:{gt:now,lte:new Date(now.getTime()+7*86400000)},
   AND:[partnerPlanScope(now),{OR:[{delivery:null,status:{in:["ORDER_PLACED","CONFIRMED","PREPARING"]}},
      {delivery:{agentId:null,status:"ASSIGNED",acceptedAt:null},status:"READY_FOR_PICKUP"}]}],
   events:{none:{actorUserId:user.id,detail:{startsWith:releaseAuditPrefix}}}
  },select:{id:true,kitchen:{select:{city:true,latitude:true,longitude:true}}}});
  const ids=new Set(eligible.filter(o=>courierCovers(agent,o.kitchen)).map(o=>o.id));
  if(!orderId)return NextResponse.json({offers:skipped.map(d=>({id:d.orderId,at:d.declinedAt,
    state:ids.has(d.orderId)?"available":d.order.delivery?.agentId?"assigned":"unavailable"}))},{"headers":{"Cache-Control":"private, no-store"}});
  if(!ids.has(orderId))return NextResponse.json({error:"Offer expired, assigned or unavailable."},{status:409});
  // Only reopen the listing. The existing locked accept route rechecks the quote and assignment.
  const result=await tx.courierOfferDecline.deleteMany({where:{agentId:agent.id,orderId}});
  return NextResponse.json({restored:result.count===1},{status:result.count===1?200:409});
 });
}
export async function GET(){return review()}
export async function POST(request:Request){
 const blocked=rejectCrossOrigin(request);if(blocked)return blocked;
 const parsed=z.object({orderId:z.string().uuid()}).safeParse(await request.json().catch(()=>null));
 return parsed.success?review(parsed.data.orderId):NextResponse.json({error:"Invalid offer."},{status:400});
}
