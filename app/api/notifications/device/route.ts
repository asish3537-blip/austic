import {NextResponse} from "next/server";
import {getCurrentUser} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {deviceNoticeCopy,deviceNoticePath,deviceNotificationKinds} from "@/lib/device-notification";
import {languagePreferenceKind} from "@/lib/account-language";
import {uuidPattern} from "@/lib/notification-target";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store"};
export async function GET(request:Request){
 const id=new URL(request.url).searchParams.get("id");
 if(!id||!uuidPattern.test(id))return NextResponse.json({error:"Invalid update"},{status:400,headers});
 const user=await getCurrentUser();
 if(!user||user.status!=="ACTIVE")return NextResponse.json({error:"Sign in first"},{status:403,headers});
 const notice=await prisma.notification.findFirst({where:{id,userId:user.id,kind:{in:deviceNotificationKinds},readAt:null,createdAt:{gte:new Date(Date.now()-86400000)}},select:{title:true,body:true,kind:true,entityId:true}});
 if(!notice)return NextResponse.json({error:"Update unavailable"},{status:404,headers});
 const preference=await prisma.notification.findFirst({where:{userId:user.id,kind:languagePreferenceKind},select:{body:true}});
 return NextResponse.json({...deviceNoticeCopy(notice,user.role,preference?.body),url:deviceNoticePath(id)},{headers});
}
