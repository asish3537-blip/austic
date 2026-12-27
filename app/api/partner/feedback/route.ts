import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { serviceUnavailable } from "@/lib/http";
export const dynamic="force-dynamic";
export async function GET(){
 const u=await getCurrentUser();
 if(!u||u.status!=="ACTIVE"||(u.role!=="MOTHER"&&u.role!=="DELIVERY_AGENT"))return NextResponse.json({error:"Partner access required."},{status:403});
 const score=u.role==="MOTHER"?"mealScore":"deliveryScore";
 try{
  const rows=await prisma.rating.findMany({where:{subjectId:u.id,[score]:{not:null},order:{status:"DELIVERED"}},orderBy:{createdAt:"desc"},take:10,select:{mealScore:true,deliveryScore:true,comment:true,createdAt:true,order:{select:{items:{select:{mealName:true}}}}}});
  return NextResponse.json({rows:rows.map(r=>({score:r[score],comment:r.comment,createdAt:r.createdAt.toISOString(),meals:r.order.items.map(i=>i.mealName).join(", ")}))},{headers:{"Cache-Control":"private, no-store"}});
 }catch{return serviceUnavailable();}
}
