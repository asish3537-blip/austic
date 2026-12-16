"use server";
import {prisma} from "@/lib/prisma";
import {requireRole} from "@/lib/auth";
import {deliveryStages} from "@/lib/delivery-promos";
import {revalidatePath} from "next/cache";
import {z} from "zod";

export async function manageCampaign(_:string,form:FormData){
 const admin=await requireRole("ADMIN");
 const action=String(form.get("action"));
 try{
  await prisma.$transaction(async tx=>{
   if(action==="draft"){
    const input=z.object({code:z.string().trim().toUpperCase().regex(/^[A-Z0-9]{4,14}$/),kind:z.enum(["DELIVERY_2","DELIVERY_3"]),value:z.coerce.number().int().min(1).max(100),cap:z.coerce.number().int().min(1).max(150),limit:z.coerce.number().int().min(1).max(10000),days:z.coerce.number().int().min(1).max(90)}).parse(Object.fromEntries(form));
    const coupon=await tx.coupon.create({data:{code:input.code,kind:input.kind,value:input.value,maximumDiscount:input.cap,usageLimit:input.limit,perCustomerLimit:1,isActive:false,startsAt:new Date(),endsAt:new Date(Date.now()+input.days*86400000)}});
    await tx.adminActivityLog.create({data:{adminId:admin.id,entityId:coupon.id,entityType:"Campaign",action:"DRAFT",newValue:input}});
   }else{
    const id=z.string().uuid().parse(form.get("id"));
    if(action!=="pause"&&action!=="publish")throw Error();
    const enable=action==="publish";
    if(enable&&form.get("confirm")!=="on")throw Error();
    const result=await tx.coupon.updateMany({where:{id,kind:{in:deliveryStages},isActive:!enable,...(enable?{endsAt:{gt:new Date()}}:{})},data:{isActive:enable}});
    if(!result.count)throw Error();
    await tx.adminActivityLog.create({data:{adminId:admin.id,entityId:id,entityType:"Campaign",action:enable?(form.get("email")==="on"?"PUBLISH_EMAIL":"PUBLISH"):"PAUSE"}});
   }
  });
 }catch{return "Could not save. Check all fields, confirmation, expiry and that the code is unique."}
 revalidatePath("/admin/campaigns");revalidatePath("/customer/dashboard");
 return action==="draft"?"Draft saved. No offer has been published.":action==="pause"?"Campaign paused.":"Campaign published.";
}