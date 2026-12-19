import {prisma} from "@/lib/prisma";
import type {UiLanguage} from "./ui-translations";
export const languagePreferenceKind="APP_LANGUAGE_PREFERENCE";
export function accountLanguage(value:unknown):UiLanguage{return value==="hi"||value==="or"?value:"en";}
export async function saveAccountLanguage(userId:string,language:UiLanguage){
  await prisma.$transaction(async tx=>{
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${"account-language:"+userId},0))`;
    const row=await tx.notification.findFirst({where:{userId,kind:languagePreferenceKind},select:{id:true}});
    const data={body:language,readAt:new Date(),emailPending:false};
    if(row)await tx.notification.update({where:{id:row.id},data});
    else await tx.notification.create({data:{...data,userId,kind:languagePreferenceKind,title:"Account language"}});
  });
}
