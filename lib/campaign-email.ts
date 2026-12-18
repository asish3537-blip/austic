"use server";
import {brandedEmail} from "./branded-email";
import {getCurrentUser} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {currentCampaign} from "@/lib/current-campaign";
import {emailConfig} from "@/lib/email";
import {offersEmailConsent} from "@/lib/customer-email-kinds";
export async function emailCurrentCampaign(id:string){
 const config=emailConfig(),u=await getCurrentUser();
 if(!config||!u||u.status!=="ACTIVE"||u.role!=="CUSTOMER"||!u.emailVerifiedAt||typeof id!=="string"||!/^[a-f0-9-]{36}$/i.test(id)||u.email.endsWith("@paustik.invalid"))return;
 const event=await prisma.adminActivityLog.findFirst({where:{entityType:"Campaign",entityId:id},orderBy:{createdAt:"desc"},select:{action:true}});
 if(event?.action!=="PUBLISH_EMAIL")return;
 const c=await currentCampaign(u.id);
 if(!c||c.id!==id)return;
 const kind="OFFER_CAMPAIGN";
 const claim=await prisma.$transaction(async tx=>{
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${"customer-email:"+u.id}))::text`;
  const userId=u.id;
  if(!await tx.notification.findFirst({where:{userId,kind:offersEmailConsent}}))return null;
  if(await tx.notification.findFirst({where:{userId,kind,OR:[{entityId:id},{createdAt:{gt:new Date(Date.now()-86400000)}}]}}))return null;
  if(!await tx.coupon.findFirst({where:{id,isActive:true,endsAt:{gt:new Date()}}}))return null;
  return tx.notification.create({data:{userId,kind,entityId:id,title:c.headline,body:c.text,emailPending:false,emailAttemptAt:new Date(),emailAttempts:1}});
 });
 if(!claim)return;
 const res=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+config.apiKey,"Content-Type":"application/json","Idempotency-Key":"offer-"+claim.id},body:JSON.stringify({from:config.from,to:[u.email],subject:"Paustik · "+c.headline,...brandedEmail({category:"Promotional offer",title:c.headline,intro:c.text,path:"/customer/dashboard",action:"View offer",unsubscribe:claim.id,note:"You subscribed to Paustik offers. Unsubscribing stops offers and keeps your order updates."})}),signal:AbortSignal.timeout(8000),cache:"no-store"});
 if(res.ok)await prisma.notification.update({where:{id:claim.id},data:{emailSentAt:new Date()}});
}