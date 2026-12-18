import {prisma} from "@/lib/prisma";
import {promoText} from "@/lib/delivery-promos";
export async function currentCampaign(customerId:string){
 const count=await prisma.order.count({where:{customerId,status:{notIn:["CANCELLED","FAILED"]}}});
 if(!count)return {id:"",headline:"Free first delivery",text:"Your first eligible meal delivery is free. Later delivery days in a plan may carry a fee."};
 if(count>2)return null;
 const now=new Date();
 const rows=await prisma.coupon.findMany({where:{kind:"DELIVERY_"+(count+1),isActive:true,startsAt:{lte:now},endsAt:{gt:now},redemptions:{none:{customerId}}},orderBy:[{endsAt:"asc"},{code:"asc"}],include:{_count:{select:{redemptions:true}}}});
 const c=rows.find(row=>row._count.redemptions<row.usageLimit);
 return c?{id:c.id,headline:Number(c.value)+"% off delivery",text:promoText(c)}:null;
}
export async function otherOffers(){
 const now=new Date();
 const rows=await prisma.coupon.findMany({where:{isActive:true,startsAt:{lte:now},endsAt:{gt:now},kind:{in:["FIXED","PERCENT","DELIVERY","DELIVERY_2","DELIVERY_3"]}},orderBy:[{endsAt:"asc"},{code:"asc"}],take:50,select:{endsAt:true,code:true,kind:true,value:true,minimumSpend:true,maximumDiscount:true,firstOrderOnly:true}});
 return rows
 .map(c=>({code:c.code,kind:c.kind,value:Number(c.value),cap:Number(c.maximumDiscount),minimum:Number(c.minimumSpend),endsAt:c.endsAt.toISOString()}));
}