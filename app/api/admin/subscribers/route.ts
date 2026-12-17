import {NextResponse} from "next/server";
import {getCurrentUser} from "@/lib/auth";
import {rejectCrossOrigin,serviceUnavailable} from "@/lib/http";
import {prisma} from "@/lib/prisma";
import {subscriberCsv,subscriberWhere} from "@/lib/campaign-contacts";

export async function POST(request:Request){
 const invalid=rejectCrossOrigin(request);
 if(invalid)return invalid;
 const admin=await getCurrentUser();
 if(!admin||admin.role!=="ADMIN"||admin.status!=="ACTIVE"||!admin.adminAuthenticatorEnabled)
   return NextResponse.json({error:"Admin sign-in required."},{status:403});
 try{
  const rows=await prisma.user.findMany({where:subscriberWhere,select:{id:true,email:true},orderBy:{id:"asc"},take:10001});
  if(rows.length>10000)return NextResponse.json({error:"Export exceeds 10,000 contacts. No partial file was created."},{status:413});
  const {body,count}=subscriberCsv(rows);
  await prisma.adminActivityLog.create({data:{adminId:admin.id,action:"EXPORT_EMAIL_SUBSCRIBERS",entityType:"Audience",entityId:admin.id,newValue:{count}}});
  return new Response(body,{headers:{"Content-Type":"text/csv; charset=utf-8","Cache-Control":"private, no-store",
    "Content-Disposition":'attachment; filename="paustik-email-subscribers.csv"',"X-Content-Type-Options":"nosniff"}});
 }catch{return serviceUnavailable()}
}
