import {redirect} from "next/navigation";
import {getCurrentUser} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {deviceOperationPath,deviceNotificationKinds} from "@/lib/device-notification";
import {notificationDestinations} from "@/lib/notification-destinations";
import {notificationTarget,uuidPattern} from "@/lib/notification-target";
export const dynamic="force-dynamic";
export default async function NotificationOpen({params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 const user=await getCurrentUser();
 if(!user||user.status!=="ACTIVE"||!uuidPattern.test(id))redirect("/notifications");
 const notice=await prisma.notification.findFirst({where:{id,userId:user.id,kind:{in:deviceNotificationKinds}},select:{title:true,body:true,kind:true,entityId:true}});
 if(!notice)redirect("/notifications");
 const operation=deviceOperationPath(notice,user.role);
 if(operation)redirect(operation);
 if(notice.kind==="MEAL_PLAN"&&user.role==="CUSTOMER"){
  const plan=notice.entityId&&uuidPattern.test(notice.entityId)?await prisma.subscription.findFirst({where:{id:notice.entityId,customerId:user.id},select:{id:true}}):null;
  redirect(plan?"/customer/orders?plans=1#plan-"+plan.id:"/customer/cart#meal-review");
 }
 if(notice.entityId&&["ORDER","PAYMENT","DELIVERY"].includes(notice.kind)){
  const destinations=await notificationDestinations(user,[notice]);
  redirect(destinations.get(notice.entityId)?.href??notificationTarget(user.role).href);
 }
 redirect("/notifications");
}
