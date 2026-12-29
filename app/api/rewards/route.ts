import {NextResponse} from "next/server";
import {z} from "zod";
import {getCurrentUser} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {rejectCrossOrigin} from "@/lib/http";
import {readBoundedBody} from "@/lib/request-body";
import {lockWallet} from "@/lib/marketplace-rules";
import {checkoutFunds} from "@/lib/pilot-wallet";
import {rewardAccount,rewardIdentity} from "@/lib/coin-account";
import {rewardsEnabled,dailyRewardRef,DAILY_LOGIN_COINS,COINS_PER_REDEMPTION,REDEMPTION_RUPEES} from "@/lib/coin-rewards-policy";
const reply=(data:object,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
const eligible=(user:Awaited<ReturnType<typeof getCurrentUser>>)=>user&&user.status==="ACTIVE"&&["CUSTOMER","MOTHER","DELIVERY_AGENT"].includes(user.role)&&!user.email.endsWith("@paustik.invalid");
const action=z.discriminatedUnion("action",[z.object({action:z.literal("daily")}).strict(),z.object({action:z.literal("redeem"),requestId:z.string().uuid()}).strict()]);
export async function GET(){
 const user=await getCurrentUser();
 if(!user||!eligible(user))return reply({enabled:false},403);
 if(!rewardsEnabled())return reply({enabled:false});
 try{
  const data=await prisma.$transaction(async tx=>{
   const account=await rewardAccount(tx,user.id);
   const funds=account.customerId?await checkoutFunds(tx,account.customerId):null;
   return {enabled:true,coins:account.coins,hasCustomer:Boolean(account.customerId),walletCredit:funds?.available??null,review:Boolean(funds?.review),canRedeem:Boolean(funds&&!funds.review&&account.coins.total>=COINS_PER_REDEMPTION)};
  },{isolationLevel:"RepeatableRead"});
  return reply(data);
 }catch{return reply({error:"Rewards are temporarily unavailable."},503);}
}
export async function POST(request:Request){
 const blocked=rejectCrossOrigin(request);if(blocked)return blocked;
 const user=await getCurrentUser();
 if(!user||!eligible(user))return reply({error:"Active account required."},403);
 if(!rewardsEnabled())return reply({enabled:false},409);
 const parsed=action.safeParse(await readBoundedBody(request,1024).then(JSON.parse).catch(()=>null));
 if(!parsed.success)return reply({error:"Invalid reward action."},400);
 const input=parsed.data;
 try{
  const result=await prisma.$transaction(async tx=>{
   const identity=await rewardIdentity(tx,user.id);
   if(!identity.members.some(m=>m.id===user.id))throw Error("ACCOUNT");
   if(input.action==="daily"){
    await lockWallet(tx,identity.rootId);
    const ref=dailyRewardRef(identity.rootId);
    const prior=await tx.coinActivity.findUnique({where:{reference:ref}});
    if(!prior)await tx.coinActivity.create({data:{userId:identity.rootId,kind:"DAILY_LOGIN",delta:DAILY_LOGIN_COINS,reference:ref}});
    return {credited:!prior,coins:prior?0:DAILY_LOGIN_COINS};
   }
   if(!identity.customerId)throw Error("CUSTOMER");
   // Serialize with checkout, other redemptions and daily claims.
   await lockWallet(tx,identity.customerId);
   if(identity.rootId!==identity.customerId)await lockWallet(tx,identity.rootId);
   const ref="coin-redemption:"+identity.rootId+":"+input.requestId;
   const prior=await tx.coinActivity.findUnique({where:{reference:ref}});
   if(prior)return {redeemed:true,amount:REDEMPTION_RUPEES,replayed:true};
   if((await checkoutFunds(tx,identity.customerId)).review)throw Error("REVIEW");
   if((await rewardAccount(tx,user.id)).coins.total<COINS_PER_REDEMPTION)throw Error("BALANCE");
   await tx.coinActivity.create({data:{userId:identity.rootId,kind:"REDEMPTION",delta:-COINS_PER_REDEMPTION,reference:ref}});
   await tx.walletLedgerEntry.create({data:{userId:identity.customerId,direction:"CREDIT",amount:REDEMPTION_RUPEES,currency:"INR",reference:ref,description:"Paustik Coins redemption",metadata:{source:"COIN_REDEMPTION",coins:COINS_PER_REDEMPTION,withdrawable:false}}});
   return {redeemed:true,amount:REDEMPTION_RUPEES,replayed:false};
  });
  return reply(result);
 }catch(e){
  const code=e instanceof Error?e.message:"";
  const err:Record<string,string>={ACCOUNT:"Active account required.",CUSTOMER:"Link an active customer workspace to redeem meal credit.",REVIEW:"Your wallet is under review.",BALANCE:"At least 500 available coins are required."};
  return reply({error:err[code]??"Rewards are temporarily unavailable."},err[code]?409:503);
 }
}
