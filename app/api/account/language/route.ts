import {NextResponse} from "next/server";
import {getCurrentUser} from "@/lib/auth";
import {rejectCrossOrigin} from "@/lib/http";
import {readBoundedBody} from "@/lib/request-body";
import {saveAccountLanguage} from "@/lib/account-language";
import {z} from "zod";
export async function POST(request:Request){
  const blocked=rejectCrossOrigin(request);if(blocked)return blocked;
  const user=await getCurrentUser();if(!user||user.status!=="ACTIVE")return NextResponse.json({error:"Sign in first."},{status:403});
  const data=z.object({language:z.enum(["en","hi","or"])}).safeParse(await readBoundedBody(request,256).then(JSON.parse).catch(()=>null));
  if(!data.success)return NextResponse.json({error:"Choose English, Hindi or Odia."},{status:400});
  await saveAccountLanguage(user.id,data.data.language);
  return NextResponse.json({saved:true},{headers:{"Cache-Control":"private, no-store"}});
}
