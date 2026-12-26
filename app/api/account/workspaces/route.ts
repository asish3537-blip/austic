import {languagePreferenceKind} from "@/lib/account-language";
import {checkKitchenName,DuplicateName} from "@/lib/unique-menu-names";
import {randomBytes} from "node:crypto";
import bcrypt from "bcryptjs";
import {applicationReceived} from "@/lib/customer-email-journey";
import {sendPendingOrderEmails} from "@/lib/order-email";
import {after,NextResponse} from "next/server";
import {z} from "zod";
import {getCurrentUser,roleHome,switchWorkspaceSession} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {rejectCrossOrigin,serviceUnavailable} from "@/lib/http";
import {isLocalAuthMode} from "@/lib/local-auth-mode";
import {deliveryPhone} from "@/lib/order-calling";
import {availableWorkspace,canSwitchWorkspace,workspaceRootId,workspaceApplicationSchema,workspaceRoleSchema} from "@/lib/role-workspace-policy";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const response=(data:object,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
const bodySchema=z.discriminatedUnion("action",[
 z.object({action:z.literal("switch"),role:workspaceRoleSchema}).strict(),
 z.object({action:z.literal("apply"),application:workspaceApplicationSchema}).strict(),
]);
async function context(){
 const user=await getCurrentUser();
 if(!user||!availableWorkspace(user)||isLocalAuthMode())return null;
 const source=await prisma.user.findUnique({where:{id:user.id}});
 if(!source||!availableWorkspace(source))return null;
 const owner=await prisma.user.findUnique({where:{id:workspaceRootId(source)}});
 if(!owner||!availableWorkspace(owner)||owner.identityOwnerId)return null;
 return {source,owner};
}
export async function GET(){
 try{
  const ctx=await context();if(!ctx)return response({error:"Sign in to manage your roles."},403);
  const roles=await prisma.user.findMany({where:{OR:[{id:ctx.owner.id},{identityOwnerId:ctx.owner.id}]},select:{role:true,status:true},orderBy:{createdAt:"asc"}});
  const address=await prisma.address.findFirst({where:{userId:ctx.source.id},orderBy:[{isDefault:"desc"},{createdAt:"asc"}],select:{phone:true,addressLine1:true,locality:true,city:true,pinCode:true}});
  return response({email:ctx.owner.emailVerifiedAt?ctx.owner.email:null,profileId:ctx.owner.id,activeRole:ctx.source.role,roles,verified:Boolean(ctx.owner.emailVerifiedAt),name:ctx.owner.name,defaults:{phone:ctx.owner.phone||ctx.source.deliveryPhone||address?.phone||"",addressLine1:address?.addressLine1||"",locality:address?.locality||"",city:address?.city||"",pinCode:address?.pinCode||""}});
 }catch{return serviceUnavailable();}
}
export async function POST(request:Request){
 const origin=rejectCrossOrigin(request);if(origin)return origin;
 const parsed=bodySchema.safeParse(await request.json().catch(()=>null));if(!parsed.success)return response({error:"Check the role and application details."},400);
 try{
  const ctx=await context();if(!ctx)return response({error:"Sign in to manage your roles."},403);
  if(!ctx.owner.emailVerifiedAt)return response({error:"Verify your email using email sign-in before adding or switching roles."},403);
  const input=parsed.data;
  const role=input.action==="switch"?input.role:input.application.role;
  const passwordHash=input.action==="apply"?await bcrypt.hash(randomBytes(32).toString("base64url"),12):"";
  const target=await prisma.$transaction(async tx=>{
    await tx.$queryRaw`SELECT id FROM paustik_marketplace.users WHERE id = ${ctx.owner.id}::uuid FOR UPDATE`;
    const [owner,source]=await Promise.all([tx.user.findUnique({where:{id:ctx.owner.id}}),tx.user.findUnique({where:{id:ctx.source.id}})]);
    if(!owner||!source||!canSwitchWorkspace(source,owner,owner))throw Error("WORKSPACE_UNAVAILABLE");
    const existing=owner.role===role?owner:await tx.user.findFirst({where:{identityOwnerId:owner.id,role}});
    if(existing)return existing;
    if(input.action!=="apply")return null;
    const app=input.application,phone=deliveryPhone(app.phone);
    if(!phone)throw Error("INVALID_PHONE");
    const profileName=app.role==="DELIVERY_AGENT" ? app.deliveryName ?? owner.name : owner.name;
    const address={recipientName:profileName,phone,addressLine1:app.addressLine1,locality:app.locality,city:app.city,pinCode:app.pinCode,isDefault:true};
    const user=await tx.user.create({data:{identityOwnerId:owner.id,name:profileName,email:owner.email,emailVerifiedAt:owner.emailVerifiedAt,deliveryPhone:phone,passwordHash,role,status:role==="CUSTOMER"?"ACTIVE":"PENDING",addresses:{create:address}}});
    if(app.role==="CUSTOMER")await tx.customerProfile.create({data:{userId:user.id}});
    else if(app.role==="MOTHER"){
      const mother=await tx.motherProfile.create({data:{userId:user.id,cuisine:app.cuisine,verificationStatus:"PENDING"}});
      await checkKitchenName(tx,app.city,app.kitchenName);
      await tx.kitchen.create({data:{motherId:mother.id,name:app.kitchenName,addressLine1:app.addressLine1,locality:app.locality,city:app.city,pinCode:app.pinCode,cuisine:app.cuisine,capacityPerDay:app.capacityPerDay,availableDays:app.availableDays.split(",").map(d=>d.trim()).filter(Boolean),operatingHours:{lunch:app.lunchWindow},verificationStatus:"PENDING",isAcceptingOrders:false}});
    }else await tx.deliveryAgentProfile.create({data:{userId:user.id,vehicleType:app.vehicleType,verificationStatus:"PENDING"}});
    if(app.role!=="CUSTOMER"){
      const preference=await tx.notification.findFirst({where:{userId:owner.id,kind:languagePreferenceKind},orderBy:{createdAt:"desc"},select:{body:true}});
      if(preference)await tx.notification.create({data:{userId:user.id,kind:languagePreferenceKind,title:"Account language",body:preference.body,readAt:new Date(),emailPending:false}});
      await tx.notification.create({data:applicationReceived(user.id)});
    }
    return user;
  });
  if(!target)return response({error:"Apply for this role first."},404);
  if(!availableWorkspace(target))return response({error:"That role is unavailable. Contact support for help."},403);
  if(target.status==="PENDING")after(()=>sendPendingOrderEmails([target.id],fetch,true));
  if(target.id!==ctx.source.id)await switchWorkspaceSession(ctx.source.id,target.id);
  return response({destination:roleHome(target),status:target.status,role:target.role});
 }catch(error){
  if(error instanceof DuplicateName)return response({error:error.message},409);
  if(error instanceof Error&&error.message==="INVALID_PHONE")return response({error:"Enter a valid Indian delivery phone number."},400);
  if(error instanceof Error&&error.message==="WORKSPACE_UNAVAILABLE")return response({error:"Your session or role has changed. Sign in again."},403);
  return serviceUnavailable();
 }
}
