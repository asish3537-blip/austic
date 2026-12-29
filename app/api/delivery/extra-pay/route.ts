import {randomUUID} from "node:crypto";
import {getCurrentUser} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {rejectCrossOrigin,serviceUnavailable} from "@/lib/http";
import {lockCourier} from "@/lib/delivery-batches";
import {decisionSchema,requestSchema,ruleSchema,extraAllowed} from "@/lib/extra-pay";
import {RIDER_GROSS_CAP_RUPEES} from "@/lib/delivery-fares";
import {canFulfil} from "@/lib/cod";

const denied=()=>Response.json({error:"Access denied."},{status:403});
export async function GET(){
 const u=await getCurrentUser();
 if(u?.role!=="ADMIN"||u.status!=="ACTIVE")return denied();
 const rows=await prisma.delivery.findMany({where:{status:{in:["ACCEPTED","GOING_TO_PICKUP"]},
  estimationRule:{path:["supplement","state"],equals:"PENDING"},order:{status:"DELIVERY_ASSIGNED"}},
  select:{id:true,estimatedPayout:true,estimationRule:true,order:{select:{orderNumber:true}},agent:{select:{user:{select:{name:true}}}}},take:100});
 return Response.json(rows.flatMap(r=>{
  const x=ruleSchema.safeParse(r.estimationRule).data?.supplement;
  return x?[{deliveryId:r.id,requestId:x.id,order:r.order.orderNumber,rider:r.agent?.user.name,base:Number(r.estimatedPayout),extra:x.extra,reason:x.reason}]:[];
 }),{headers:{"Cache-Control":"private, no-store"}});
}
export async function POST(req:Request){
 const blocked=rejectCrossOrigin(req);if(blocked)return blocked;
 const u=await getCurrentUser();
 if(!u||u.status!=="ACTIVE"||!["ADMIN","DELIVERY_AGENT"].includes(u.role))return denied();
 const input=(u.role==="ADMIN"?decisionSchema:requestSchema).safeParse(await req.json().catch(()=>null)).data;
 if(!input)return Response.json({error:"Check the amount and reason."},{status:400});
 try{
 const saved=await prisma.$transaction(async tx=>{
 const owner=await tx.delivery.findUnique({where:{id:input.deliveryId},select:{agentId:true}});
 if(!owner?.agentId)return false;
 await lockCourier(tx,owner.agentId);
 const d=await tx.delivery.findFirst({where:{id:input.deliveryId,agentId:owner.agentId,status:{in:["ACCEPTED","GOING_TO_PICKUP"]},
  order:{status:"DELIVERY_ASSIGNED"},agent:{verificationStatus:"APPROVED",user:{status:"ACTIVE"}}},include:{agent:true,order:true}});
 if(!d?.agent||!d.estimatedPayout||!canFulfil(d.order)||d.order.orderNumber.startsWith("TEST-"))return false;
 const rule=ruleSchema.safeParse(d.estimationRule).data;
 if(!rule||!d.estimationRule||typeof d.estimationRule!=="object"||Array.isArray(d.estimationRule))return false;
 const prev=rule.supplement;
 const now=new Date().toISOString();
 const base=Number(d.estimatedPayout);
 let supplement;
 if("extra" in input){
  if(prev||d.agent.userId!==u.id||!extraAllowed(base,input.extra,Math.min(rule.courierCap,RIDER_GROSS_CAP_RUPEES)))return false;
  supplement={id:randomUUID(),state:"PENDING",extra:input.extra,reason:input.reason,requestedBy:u.id,requestedAt:now};
 }else{
  if(!prev||input.approve&&!extraAllowed(base,prev.extra,Math.min(rule.courierCap,RIDER_GROSS_CAP_RUPEES))||prev.state!=="PENDING"||prev.id!==input.requestId||prev.requestedBy!==d.agent.userId||u.id===prev.requestedBy)return false;
  supplement={...prev,state:input.approve?"APPROVED":"DECLINED",decidedBy:u.id,decidedAt:now};
  await tx.notification.create({data:{userId:d.agent.userId,kind:"DELIVERY",entityId:d.orderId,title:"Extra pay request",body:"₹"+prev.extra+" · "+supplement.state}});
 }
 await tx.delivery.update({where:{id:d.id},data:{estimationRule:{...d.estimationRule,supplement},...(supplement.state==="APPROVED"?{estimatedPayout:d.estimatedPayout.plus(supplement.extra)}:{})}});
 return true;
 });
 return saved?Response.json({ok:true}):Response.json({error:"Request unavailable. Refresh the delivery."},{status:409});
 }catch{return serviceUnavailable()}
}
