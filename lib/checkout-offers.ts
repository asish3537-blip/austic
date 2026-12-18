import {stageFor,stageSaving,deliveryStages} from "@/lib/delivery-promos";
import type {Prisma} from "@/app/generated/prisma/client";
import {couponDiscount} from "@/lib/dispatch-rules";

export type CheckoutOffer={code:string;kind:string;value:number;minimumSpend:number;maximumDiscount:number;endsAt:string;firstOrderOnly:boolean;eligible:boolean;saving:number; reason?:string; stage?:number; percent?:number};
export function checkoutOffer(c:{code:string;kind:string;value:unknown;minimumSpend:unknown;maximumDiscount:unknown;endsAt:Date;firstOrderOnly:boolean},food:number,delivery:number):CheckoutOffer{
 const stage=stageFor(c.kind);
 const saving=food>=Number(c.minimumSpend)?stage?stageSaving(delivery,Number(c.value),Number(c.maximumDiscount)):couponDiscount(c.kind,Number(c.value),Number(c.maximumDiscount),food,delivery):0;
 return {code:c.code,kind:stage?"DELIVERY":c.kind,value:stage?saving:Number(c.value),minimumSpend:Number(c.minimumSpend),maximumDiscount:Number(c.maximumDiscount),endsAt:c.endsAt.toISOString(),firstOrderOnly:c.firstOrderOnly,eligible:saving>0,saving};
}
export async function availableCheckoutOffers(tx:Prisma.TransactionClient,customerId:string,food:number,delivery:number,asap=false){
 const now=new Date();
 const coupons=await tx.coupon.findMany({where:{isActive:true,startsAt:{lte:now},endsAt:{gt:now},kind:{in:asap?["DELIVERY"]:["FIXED","PERCENT","DELIVERY",...deliveryStages]}},orderBy:[{endsAt:"asc"},{code:"asc"}],take:50});
 if(!coupons.length)return [];
 const ids=coupons.map(c=>c.id);
 const [total,personal,orders]=await Promise.all([
  tx.couponRedemption.groupBy({by:["couponId"],where:{couponId:{in:ids}},_count:{_all:true}}),
  tx.couponRedemption.groupBy({by:["couponId"],where:{couponId:{in:ids},customerId},_count:{_all:true}}),
  tx.order.count({where:{customerId,status:{notIn:["CANCELLED","FAILED"]}}})
 ]);
 const all=new Map(total.map(r=>[r.couponId,r._count._all])),mine=new Map(personal.map(r=>[r.couponId,r._count._all]));
 return coupons.map(c=>{
    const offer=checkoutOffer(c,food,delivery),stage=stageFor(c.kind);
    const reason=(all.get(c.id)??0)>=c.usageLimit?"limit":
      (mine.get(c.id)??0)>=c.perCustomerLimit?"used":
      c.firstOrderOnly&&orders>0?"first":stage&&stage!==orders+1?"stage":
      food<offer.minimumSpend?"minimum":!offer.eligible?"delivery":"";
    return {...offer,eligible:!reason,reason,saving:reason?0:offer.saving,
      ...(stage?{stage,percent:Number(c.value)}:{})};
  }).sort((a,b)=>Number(b.eligible)-Number(a.eligible));
}
