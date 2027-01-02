import {NextResponse} from "next/server";
import {getCurrentUser} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {orderPageSize} from "@/lib/order-view";

const respond=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
const fields={
  orderNumber:true,scheduledFor:true,status:true,paymentStatus:true,
  items:{select:{quantity:true,mealName:true}},
} as const;

export async function GET(request:Request){
 const user=await getCurrentUser();
 const params=new URL(request.url).searchParams;
 if(!user||user.status!=="ACTIVE"||user.role!==params.get("role"))return respond({error:"Forbidden"},403);
 const status=params.get("status");
 const page=Number(params.get("page")??1);
 if((status!=="DELIVERED"&&status!=="CANCELLED")||!Number.isSafeInteger(page)||page<1||page>10000)
   return respond({error:"Invalid filter"},400);
 const paging={skip:(page-1)*orderPageSize,take:orderPageSize+1};
 try{
  if(user.role==="DELIVERY_AGENT"){
   const agent=await prisma.deliveryAgentProfile.findUnique({where:{userId:user.id},select:{id:true,verificationStatus:true}});
   if(agent?.verificationStatus!=="APPROVED")return respond({error:"Forbidden"},403);
   const rows=await prisma.delivery.findMany({
    where:{agentId:agent.id,status},...paging,
    orderBy:status==="DELIVERED"?[{deliveredAt:{sort:"desc",nulls:"last"}},{id:"desc"}]:[{updatedAt:"desc"},{id:"desc"}],
    select:{deliveredAt:true,order:{select:{...fields,kitchen:{select:{name:true}}}}}
   });
   return respond({more:rows.length>orderPageSize,rows:rows.slice(0,orderPageSize).map(({order,deliveredAt})=>({
    orderNumber:order.orderNumber,scheduledFor:order.scheduledFor,items:order.items,
    kitchen:order.kitchen.name,deliveredAt,paymentStatus:order.paymentStatus,status
   }))});
  }
  if(user.role==="MOTHER"){
   const mother=await prisma.motherProfile.findUnique({where:{userId:user.id},select:{id:true,verificationStatus:true}});
   if(mother?.verificationStatus!=="APPROVED")return respond({error:"Forbidden"},403);
   const rows=await prisma.order.findMany({
    where:{motherId:mother.id,status},...paging,orderBy:status==="DELIVERED"?[{delivery:{deliveredAt:{sort:"desc",nulls:"last"}}},{updatedAt:"desc"},{id:"desc"}]:[{updatedAt:"desc"},{id:"desc"}],
    select:{...fields,delivery:{select:{deliveredAt:true}}}
   });
   return respond({more:rows.length>orderPageSize,rows:rows.slice(0,orderPageSize).map(({delivery,...order})=>({...order,deliveredAt:delivery?.deliveredAt}))});
  }
  return respond({error:"Forbidden"},403);
 }catch{return respond({error:"History unavailable"},503);}
}
