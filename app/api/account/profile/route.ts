import {profileContact} from "@/lib/profile-contact";
import {deliveryPhone} from "@/lib/order-calling";
import {NextResponse} from "next/server";
import {z} from "zod";
import {getCurrentUser} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {rejectCrossOrigin,serviceUnavailable} from "@/lib/http";
import {normalizeKitchenImage} from "@/lib/kitchen-branding";
import {isLocalAuthMode} from "@/lib/local-auth-mode";
export const dynamic="force-dynamic";
const select={name:true,email:true,phone:true,deliveryPhone:true,role:true,avatarImage:true};
const schema=z.object({deliveryPhone:z.string().trim().max(24).refine(v=>!!deliveryPhone(v)).transform(v=>deliveryPhone(v)).optional(),name:z.string().trim().min(2).max(80).optional(),avatarImage:z.string().max(280000).nullable().optional()}).strict().refine(x=>x.deliveryPhone!==undefined||x.name!==undefined||x.avatarImage!==undefined);
export async function GET(){const u=await getCurrentUser();if(!u||u.status!=="ACTIVE")return NextResponse.json({error:"Sign in to view your profile."},{status:403});if(isLocalAuthMode())return NextResponse.json({profile:{name:u.name,email:u.email,role:u.role,phone:null,avatarImage:null},preview:true},{headers:{"Cache-Control":"private, no-store"}});try{return NextResponse.json({profile:{...await prisma.user.findUniqueOrThrow({where:{id:u.id},select}),contactId:await profileContact(u),email:u.email}},{headers:{"Cache-Control":"private, no-store"}});}catch{return serviceUnavailable();}}
export async function POST(req:Request){const blocked=rejectCrossOrigin(req);if(blocked)return blocked;const u=await getCurrentUser();if(!u||u.status!=="ACTIVE")return NextResponse.json({error:"Sign in to update your profile."},{status:403});if(isLocalAuthMode())return NextResponse.json({error:"Profile editing requires your connected account."},{status:409});if(Number(req.headers.get("content-length")||0)>300000)return NextResponse.json({error:"Image is too large."},{status:413});const p=schema.safeParse(await req.json().catch(()=>null));if(!p.success)return NextResponse.json({error:"Check your name, Indian delivery number and photo."},{status:400});let avatarImage=p.data.avatarImage;try{if(avatarImage)avatarImage=normalizeKitchenImage(avatarImage);}catch{return NextResponse.json({error:"Choose a PNG, JPG or WebP using the photo picker."},{status:400});}try{const phone=p.data.deliveryPhone;const profile=await prisma.$transaction(async tx=>{
 if(phone && u.role==="CUSTOMER"){
  await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${"customer-address:"+u.id},0))`;
  const current=await tx.address.findFirst({where:{userId:u.id,isDefault:true}});
  if(current && current.recipientName.trim().toLowerCase()===u.name.trim().toLowerCase() && deliveryPhone(current.phone)!==phone){
   await tx.address.update({where:{id:current.id},data:{isDefault:false}});
   const {userId,label,addressLine1,addressLine2,locality,city,pinCode,latitude,longitude}=current;
   await tx.address.create({data:{userId,label,addressLine1,addressLine2,locality,city,pinCode,latitude,longitude,recipientName:p.data.name??u.name,phone,isDefault:true}});
  }
 }
 return tx.user.update({where:{id:u.id},data:{...(p.data.deliveryPhone?{deliveryPhone:p.data.deliveryPhone}:{}),...(p.data.name!==undefined?{name:p.data.name}:{}),...(avatarImage!==undefined?{avatarImage}:{})},select});});return NextResponse.json({profile:{...profile,contactId:await profileContact(u),email:u.email},message:"Profile saved."});}catch{return serviceUnavailable();}}
