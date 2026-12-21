import {prisma} from "@/lib/prisma";
import {isLocalAuthMode} from "@/lib/local-auth-mode";

/** Read just the latest genuine unread account update on dashboard load. */
export async function latestCustomerHomeNotice(userId:string,now=new Date()){
 if(isLocalAuthMode())return null;
 return prisma.notification.findFirst({
   where:{userId,readAt:null,kind:{in:["SYSTEM","AREA_AVAILABLE","ACCOUNT"]},title:{not:"Push notification test"},createdAt:{gte:new Date(now.getTime()-7*86400000)}},
   orderBy:[{createdAt:"desc"},{id:"desc"}],
   select:{title:true,createdAt:true},
 });
}
