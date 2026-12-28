import {kitchenOfferAllows,fleetOfferAllows} from "./kitchen-delivery-policy";
import {prisma} from "@/lib/prisma";
import {courierCovers} from "@/lib/courier-area";
import {canFulfil} from "@/lib/cod";
import {notificationTarget,uuidPattern} from "./notification-target";
export async function notificationDestinations(user:{id:string;role:string},items:{entityId:string|null;kind:string}[]){
 const ids=[...new Set(items.flatMap(item=>item.entityId&&uuidPattern.test(item.entityId)&&(["ORDER","PAYMENT","DELIVERY"].includes(item.kind)||user.role==="ADMIN"&&item.kind==="SYSTEM")?[item.entityId]:[]))];
 const result=new Map<string,ReturnType<typeof notificationTarget> & { kitchenName?:string }>();if(!ids.length)return result;
 if(user.role==="DELIVERY_AGENT"){
  const agent=await prisma.deliveryAgentProfile.findUnique({where:{userId:user.id}});if(!agent||agent.verificationStatus!=="APPROVED")return result;
  const orders=await prisma.order.findMany({where:{id:{in:ids},OR:[{delivery:{agentId:agent.id}},{delivery:{agentId:null}},{delivery:null}]},select:{id:true,kitchenId:true,ownFleet:true,orderNumber:true,status:true,paymentStatus:true,policySnapshot:true,kitchen:{select:{city:true,latitude:true,longitude:true}},bulkDeliveryRequest:{select:{id:true}},courierDeclines:{where:{agentId:agent.id},select:{agentId:true}},delivery:{select:{id:true,agentId:true,status:true,kitchenOfferAgentId:true,kitchenOfferExpiresAt:true}}}});
  for(const order of orders){const assigned=order.delivery?.agentId===agent.id;const offered=fleetOfferAllows(order,agent)&&!order.delivery?.agentId&&(!order.delivery||kitchenOfferAllows(order.delivery,agent.id))&&!order.bulkDeliveryRequest&&!order.courierDeclines.length&&canFulfil(order)&&courierCovers(agent,order.kitchen)&&["ORDER_PLACED","CONFIRMED","PREPARING","READY_FOR_PICKUP"].includes(order.status);result.set(order.id,notificationTarget(user.role,{...order,deliveryId:order.delivery?.id,assignedToRider:assigned,offeredToRider:offered}));}
  return result;
 }
 const scope=user.role==="CUSTOMER"?{customerId:user.id}:user.role==="MOTHER"?{mother:{userId:user.id}}:user.role==="ADMIN"?{}:null;if(!scope)return result;
 const orders=await prisma.order.findMany({where:{id:{in:ids},...scope},select:{id:true,orderNumber:true,status:true,kitchen:{select:{name:true}}}});
 for(const order of orders)result.set(order.id,{...notificationTarget(user.role,order),kitchenName:order.kitchen.name});
 return result;
}
