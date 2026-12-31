import {asapReservations} from "./asap-credit";
import type { Prisma } from "@/app/generated/prisma/client";
import {customerCoins,coinStatement} from "./customer-coins";
import {coinBalance,rewardDays,rewardsEnabled} from "./coin-rewards-policy";
// Caller holds the same customer lock as wallet and order creation when spending.
async function legacyCoinAccount(tx:Prisma.TransactionClient,customerId:string){
  const [delivered,orders,shipments]=await Promise.all([
    tx.order.findMany({where:{customerId,status:"DELIVERED",paymentStatus:"CAPTURED",currency:"INR",
        payments:{some:{currency:"INR",status:"CAPTURED",amount:{gt:0},capturedAt:{not:null},refundedAt:null,
          OR:[{provider:"razorpay",idempotencyKey:{startsWith:"razorpay:live:order_"},providerPaymentId:{startsWith:"pay_"}},{provider:"cash_on_delivery",providerPaymentId:{startsWith:"cod:"}}]},
          none:{status:{in:["REFUNDED","PARTIALLY_REFUNDED"]}}}},
        select:{id:true,orderNumber:true},orderBy:[{createdAt:"desc"},{id:"desc"}]}),
    tx.order.findMany({where:{customerId,currency:"INR",discountAmount:{gt:0},policySnapshot:{path:["coinsUsed"],gt:0}},select:{orderNumber:true,status:true,paymentStatus:true,policySnapshot:true},orderBy:{createdAt:"desc"}})
    ,asapReservations(tx,customerId)
  ]);
  for(const s of shipments)if(s.kind==="coins")orders.push({orderNumber:"ASAP · "+s.id.slice(0,8),status:s.status==="DELIVERED"?"DELIVERED":s.status==="CANCELLED"?"CANCELLED":"ORDER_PLACED",paymentStatus:"PENDING",policySnapshot:{coinsUsed:s.paise}});
  return coinStatement(customerCoins(delivered),orders);
}

/** One connected identity; each role can earn on distinct paid deliveries, but switching roles cannot duplicate a reward. */
export async function rewardIdentity(tx:Prisma.TransactionClient,userId:string){
 const user=await tx.user.findUniqueOrThrow({where:{id:userId},select:{id:true,identityOwnerId:true,role:true,status:true,email:true}});
 const rootId=user.identityOwnerId??user.id;
 const members=await tx.user.findMany({where:{OR:[{id:rootId},{identityOwnerId:rootId}],status:"ACTIVE",role:{in:["CUSTOMER","MOTHER","DELIVERY_AGENT"]}},select:{id:true,role:true}});
 return {rootId,customerId:members.find(x=>x.role==="CUSTOMER")?.id??null,members};
}
export async function rewardAccount(tx:Prisma.TransactionClient,userId:string,now=new Date()){
 const {rootId,customerId,members}=await rewardIdentity(tx,userId);
 const ids=members.map(m=>m.id);
 const days=rewardDays(now);
 const [delivered,uses,shipments,delta,activities,loginDays,invites,recentInvites]=await Promise.all([
   tx.order.findMany({where:{status:"DELIVERED",paymentStatus:"CAPTURED",currency:"INR",OR:[{customerId:{in:ids}},{mother:{userId:{in:ids}}},{delivery:{agent:{userId:{in:ids}}}}],
    payments:{some:{currency:"INR",status:"CAPTURED",amount:{gt:0},capturedAt:{not:null},refundedAt:null,sourceRefund:null,
     OR:[{provider:"razorpay",idempotencyKey:{startsWith:"razorpay:live:order_"},providerPaymentId:{startsWith:"pay_"}},{provider:"cash_on_delivery",providerPaymentId:{startsWith:"cod:"}}]},
     none:{OR:[{status:{in:["REFUNDED","PARTIALLY_REFUNDED"]}},{sourceRefund:{isNot:null}}]}},
    ledgerEntries:{none:{OR:[{category:"REFUND"},{reference:{startsWith:"dispute:"}}]}}},
    select:{id:true,orderNumber:true,delivery:{select:{deliveredAt:true}}},orderBy:[{createdAt:"desc"},{id:"desc"}]}),
   customerId?tx.order.findMany({where:{customerId,currency:"INR",discountAmount:{gt:0},policySnapshot:{path:["coinsUsed"],gt:0}},select:{orderNumber:true,status:true,paymentStatus:true,policySnapshot:true},orderBy:{createdAt:"desc"}}):[],
   customerId?asapReservations(tx,customerId):[],
   tx.coinActivity.aggregate({where:{userId:rootId},_sum:{delta:true}}),
   tx.coinActivity.findMany({where:{userId:rootId},orderBy:[{createdAt:"desc"},{id:"desc"}],take:60,select:{id:true,kind:true,delta:true,createdAt:true,reference:true}}),
   tx.coinActivity.findMany({where:{userId:rootId,reference:{in:days.map(d=>"daily-login:"+rootId+":"+d)}},select:{reference:true}}),
   tx.inviteReward.count({where:{inviterId:rootId}}),
   tx.inviteReward.findMany({where:{inviterId:rootId},select:{resolvedAt:true},orderBy:{resolvedAt:"desc"},take:60})
 ]);
 const combinedUses:Parameters<typeof coinStatement>[1]=[...uses];
 for(const s of shipments)if(s.kind==="coins")combinedUses.push({orderNumber:"ASAP · "+s.id.slice(0,8),status:s.status==="DELIVERED"?"DELIVERED":s.status==="CANCELLED"?"CANCELLED":"ORDER_PLACED",paymentStatus:"PENDING",policySnapshot:{coinsUsed:s.paise}});
 const base=customerCoins(delivered);
 const earned={...base,welcome:customerId?base.welcome:0,total:base.total-(customerId?0:base.welcome)};
 const statement=coinStatement(earned,combinedUses);
 const refs=new Set(loginDays.map(d=>d.reference));
 const streak=days.map(day=>({day,claimed:refs.has("daily-login:"+rootId+":"+day)}));
 const awards=statement.awards.map((a,i)=>({...a,orderId:delivered[i].id,at:delivered[i].delivery?.deliveredAt?.toISOString()??null}));
 return {rootId,customerId,coins:{...statement,total:coinBalance(earned.total,statement.used,(delta._sum.delta??0)+invites*500),awards,streak,activities:[...activities.map(a=>({id:a.id,kind:a.kind,delta:a.delta,createdAt:a.createdAt.toISOString()})),...recentInvites.map((a,i)=>({id:"invite-"+i,kind:"INVITE",delta:500,createdAt:a.resolvedAt!.toISOString()}))].sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).slice(0,60)}};
}
export async function coinAccount(tx:Prisma.TransactionClient,customerId:string){
 if(!rewardsEnabled())return legacyCoinAccount(tx,customerId);
 return (await rewardAccount(tx,customerId)).coins;
}
