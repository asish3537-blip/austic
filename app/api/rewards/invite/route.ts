import {randomBytes} from "node:crypto";
import {z} from "zod";
import {getCurrentUser} from "@/lib/auth";
import {rejectCrossOrigin} from "@/lib/http";
import {readBoundedBody} from "@/lib/request-body";
import {prisma} from "@/lib/prisma";
import {rewardIdentity} from "@/lib/coin-account";
import {rewardsEnabled} from "@/lib/coin-rewards-policy";
import {lockWallet} from "@/lib/marketplace-rules";

const reply=(data:object,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
const schema=z.discriminatedUnion("action",[
 z.object({action:z.literal("share")}).strict(),
 z.object({action:z.literal("open"),session:z.string().uuid()}).strict(),
 z.object({action:z.literal("finish"),session:z.string().uuid(),code:z.string().trim().toUpperCase().regex(/^[A-F0-9]{10}$/).nullable()}).strict()
]);
const fields={id:true,status:true,role:true,email:true,createdAt:true,phone:true,emailVerifiedAt:true,phoneVerifiedAt:true,identityOwnerId:true} as const;
function verified(u:{status:string;role:string;email:string;emailVerifiedAt:Date|null;phoneVerifiedAt:Date|null;identityOwnerId:string|null}){
 return !u.identityOwnerId&&u.status==="ACTIVE"&&["CUSTOMER","MOTHER","DELIVERY_AGENT"].includes(u.role)&&!u.email.endsWith("@paustik.invalid")&&!!(u.emailVerifiedAt||u.phoneVerifiedAt);
}
export async function POST(req:Request){
 const blocked=rejectCrossOrigin(req);if(blocked)return blocked;
 if(!rewardsEnabled()||process.env.PAUSTIK_INVITES_DISABLED==="true")return reply({},404);
 const user=await getCurrentUser();
 if(!user||user.status!=="ACTIVE")return reply({},403);
 const parsed=schema.safeParse(await readBoundedBody(req,512).then(JSON.parse).catch(()=>null));
 if(!parsed.success)return reply({},400);
 const input=parsed.data;
 try{return await prisma.$transaction(async tx=>{
  const {rootId,members,customerId}=await rewardIdentity(tx,user.id);
  if(!members.some(m=>m.id===user.id))return reply({},403);
  await lockWallet(tx,rootId);
  const owner=await tx.user.findUniqueOrThrow({where:{id:rootId},select:fields});
  if(!verified(owner))return reply({},403);
  const where={ownerId:rootId};
  const row=await tx.inviteReward.findUnique({where});
  if(input.action==="share"){
   if(row?.code)return reply({code:row.code});
   const data={code:randomBytes(5).toString("hex").toUpperCase(),issuedAt:new Date()};
   await tx.inviteReward.upsert({where,create:{...where,...data},update:data});
   return reply({code:data.code});
  }
  if(!customerId||row?.resolvedAt)return reply({prompt:false});
  // The first signed-in app session may resolve this once, even after a role switch.
  if(input.action==="open"){
   if(row?.firstOpen)return reply({prompt:row.firstOpen===input.session});
   const eligible=await tx.inviteReward.findFirst({where:{issuedAt:{lt:owner.createdAt}},select:{ownerId:true}});
   const data={firstOpen:input.session,resolvedAt:eligible?null:new Date()};
   await tx.inviteReward.upsert({where,create:{...where,...data},update:data});
   return reply({prompt:!!eligible});
  }
  if(row?.firstOpen!==input.session)return reply({},409);
  if(!input.code){
   await tx.inviteReward.update({where,data:{resolvedAt:new Date()}});
   return reply({prompt:false});
  }
  const source=await tx.inviteReward.findUnique({where:{code:input.code},select:{issuedAt:true,owner:{select:fields}}});
  if(!source?.issuedAt||source.issuedAt>=owner.createdAt||!verified(source.owner)||source.owner.id===rootId||
     source.owner.email.toLowerCase()===owner.email.toLowerCase()||(owner.phone&&owner.phone===source.owner.phone))return reply({},422);
  // One immutable row funds the inviter. The customer's existing welcome grant covers the joiner.
  await tx.inviteReward.update({where,data:{inviterId:source.owner.id,resolvedAt:new Date()}});
  return reply({credited:true});
 })}catch{return reply({},503)}
}
