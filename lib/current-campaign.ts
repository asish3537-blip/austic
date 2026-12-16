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
export async function otherOffers(customerId:string){
 const now=new Date();
 const [count,rows]=await Promise.all([
  prisma.order.count({where:{customerId,status:{notIn:["CANCELLED","FAILED"]}}}),
  prisma.coupon.findMany({where:{isActive:true,startsAt:{lte:now},endsAt:{gt:now},kind:{in:["FIXED","PERCENT","DELIVERY"]}},orderBy:[{endsAt:"asc"},{code:"asc"}],take:50,select:{code:true,kind:true,value:true,minimumSpend:true,maximumDiscount:true,firstOrderOnly:true,usageLimit:true,perCustomerLimit:true,_count:{select:{redemptions:true}},redemptions:{where:{customerId},select:{id:true}}}})
 ]);
 return rows.filter(c=>(!c.firstOrderOnly||count===0)&&c._count.redemptions<c.usageLimit&&c.redemptions.length<c.perCustomerLimit)
 .map(c=>c.code+" · "+(c.kind==="PERCENT"?Number(c.value)+"% off food, up to ₹"+Number(c.maximumDiscount):"Up to ₹"+Math.min(Number(c.value),Number(c.maximumDiscount))+" off "+(c.kind==="DELIVERY"?"delivery":"food"))+(Number(c.minimumSpend)>0?" · minimum food ₹"+Number(c.minimumSpend):""));
}