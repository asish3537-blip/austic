import {prisma} from "@/lib/prisma";
import {promoText,stageFor} from "@/lib/delivery-promos";
export async function currentCampaign(customerId:string){
 const count=await prisma.order.count({where:{customerId,status:{notIn:["CANCELLED","FAILED"]}}});
 if(!count)return {id:"",headline:"Free first delivery",text:"Your first eligible meal delivery is free. Later delivery days in a plan may carry a fee."};
 if(count>2)return null;
 const now=new Date();
 const rows=await prisma.coupon.findMany({where:{kind:"DELIVERY_"+(count+1),isActive:true,startsAt:{lte:now},endsAt:{gt:now},redemptions:{none:{customerId}}},orderBy:[{endsAt:"asc"},{code:"asc"}],include:{_count:{select:{redemptions:true}}}});
 const c=rows.find(row=>row._count.redemptions<row.usageLimit);
 return c?{id:c.id,headline:Number(c.value)+"% off delivery",text:promoText(c)}:null;
}
/** Account eligibility only; the final quote still checks food spend and the delivery fee. */
export function homeCouponEligible(c:{kind:string;firstOrderOnly:boolean;usageLimit:number;perCustomerLimit:number},orders:number,total:number,personal:number){
 const stage=stageFor(c.kind);
 return total<c.usageLimit&&personal<c.perCustomerLimit&&(!c.firstOrderOnly||orders===0)&&(!stage||stage===orders+1);
}
export async function otherOffers(customerId:string){
 const now=new Date();
 const rows=await prisma.coupon.findMany({where:{isActive:true,startsAt:{lte:now},endsAt:{gt:now},kind:{in:["FIXED","PERCENT","DELIVERY","DELIVERY_2","DELIVERY_3"]}},orderBy:[{endsAt:"asc"},{code:"asc"}],take:50,select:{id:true,endsAt:true,code:true,kind:true,value:true,minimumSpend:true,maximumDiscount:true,firstOrderOnly:true,usageLimit:true,perCustomerLimit:true}});
 if(!rows.length)return [];
 const ids=rows.map(c=>c.id);
 const [total,personal,orders]=await Promise.all([
  prisma.couponRedemption.groupBy({by:["couponId"],where:{couponId:{in:ids}},_count:{_all:true}}),
  prisma.couponRedemption.groupBy({by:["couponId"],where:{couponId:{in:ids},customerId},_count:{_all:true}}),
  prisma.order.count({where:{customerId,status:{notIn:["CANCELLED","FAILED"]}}})
 ]);
 const all=new Map(total.map(r=>[r.couponId,r._count._all])),mine=new Map(personal.map(r=>[r.couponId,r._count._all]));
 return rows.filter(c=>homeCouponEligible(c,orders,all.get(c.id)??0,mine.get(c.id)??0)).map(c=>({code:c.code,kind:c.kind,value:Number(c.value),cap:Number(c.maximumDiscount),minimum:Number(c.minimumSpend),endsAt:c.endsAt.toISOString()}));
}
