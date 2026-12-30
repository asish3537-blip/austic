import {mondayOf} from "@/lib/kitchen-preflight";
import {NextResponse} from "next/server";
import {z} from "zod";
import {getCurrentUser} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {rejectCrossOrigin,serviceUnavailable} from "@/lib/http";
import {lockMenu,DuplicateName,nameKey} from "@/lib/unique-menu-names";
import {weeklyRepeatDates,mapWeeklySlot} from "@/lib/weekly-menu-repeat";
import {slotAllowed,componentsAllowed} from "@/lib/service-windows";
import {mealPriceAllowed} from "@/lib/marketplace-rules";
class ScheduleError extends Error{}
const input=z.object({cycleId:z.string().uuid(),target:z.iso.date(),servings:z.number().int().min(1).max(200),publish:z.boolean().default(false)});
export async function GET(){
 const user=await getCurrentUser();if(!user||user.role!=="MOTHER"||user.status!=="ACTIVE")return NextResponse.json({error:"Mother access required."},{status:403});
 try{
  const weeks=await prisma.menuCycle.findMany({where:{kitchen:{mother:{userId:user.id}},menus:{some:{meal:{product:null}}}},orderBy:{startsOn:"desc"},take:26,select:{id:true,startsOn:true,endsOn:true,status:true,_count:{select:{menus:true}}}});
  const slots=await prisma.menu.findMany({where:{kitchen:{mother:{userId:user.id}},serviceDate:{gte:new Date(Date.now()-7*86400000)}},distinct:["serviceDate"],select:{serviceDate:true}});
  const occupied=Array.from(new Set(slots.map(row=>mondayOf(row.serviceDate))));
  return NextResponse.json({occupied,weeks:weeks.filter(w=>w.startsOn.getUTCDay()===1&&w.endsOn.getTime()-w.startsOn.getTime()===6*86400000).map(w=>({id:w.id,start:w.startsOn.toISOString().slice(0,10),end:w.endsOn.toISOString().slice(0,10),count:w._count.menus,status:w.status}))},{headers:{"Cache-Control":"private, no-store"}});
 }catch{return serviceUnavailable();}
}
export async function POST(request:Request){
 const blocked=rejectCrossOrigin(request);if(blocked)return blocked;
 const user=await getCurrentUser();if(!user||user.role!=="MOTHER"||user.status!=="ACTIVE")return NextResponse.json({error:"Mother access required."},{status:403});
 const parsed=input.safeParse(await request.json().catch(()=>null));if(!parsed.success)return NextResponse.json({error:"Choose the source week, new Monday and fresh servings."},{status:400});
 const x=parsed.data;
 try{
  const result=await prisma.$transaction(async tx=>{
   const kitchen=await tx.kitchen.findFirst({where:{mother:{userId:user.id}},include:{mother:{select:{verificationStatus:true}}}});if(!kitchen)throw new ScheduleError("Your kitchen is not set up.");
   await lockMenu(tx,kitchen.id);
   const source=await tx.menuCycle.findFirst({where:{id:x.cycleId,kitchenId:kitchen.id},include:{menus:{where:{meal:{product:null}},include:{meal:true},take:201}}});
   if(!source)throw new ScheduleError("Choose a menu week from your own kitchen.");
   if(!source.menus.length||source.menus.length>200)throw new ScheduleError("Choose a week with 1–200 saved meal slots.");
   let dates:Date[];try{dates=weeklyRepeatDates(source.startsOn,source.endsOn,x.target);}catch(e){throw new ScheduleError((e as Error).message);}
   if(await tx.menu.count({where:{kitchenId:kitchen.id,serviceDate:{in:dates}}}))throw new ScheduleError("The new week already contains meals. No menus or stock were changed.");
   const planned=source.menus.map(row=>{
    if(!slotAllowed(row.mealPeriod,row.deliveryTime)||(!row.meal.oneTimeOnly&&(!mealPriceAllowed(row.meal.tier,Number(row.meal.price),row.mealPeriod,row.meal.kitchenNet==null?null:Number(row.meal.kitchenNet))||!componentsAllowed(row.mealPeriod,row.meal.components))))throw new ScheduleError("Update the source meal time, composition or price before repeating: "+row.meal.name);
    let serviceDate:Date;try{serviceDate=mapWeeklySlot(source.startsOn,row.serviceDate,dates,row.deliveryTime);}catch(e){throw new ScheduleError((e as Error).message);}
    return {mealId:row.mealId,name:row.meal.name,serviceDate,mealPeriod:row.mealPeriod,deliveryTime:row.deliveryTime};
   });
   const keys=new Set<string>();
   for(const p of planned){const key=JSON.stringify([nameKey(p.name),p.serviceDate.toISOString(),p.mealPeriod]);if(keys.has(key))throw new ScheduleError("The source week contains duplicate meal names for the same slot.");keys.add(key);}
   // Lock shared with the single-dish scheduler; never copy existing bookings or stock.
   const ready=kitchen.mother.verificationStatus==="APPROVED"&&kitchen.verificationStatus==="APPROVED"&&kitchen.isAcceptingOrders&&kitchen.latitude!==null&&kitchen.longitude!==null;
   if(x.publish&&!ready)throw new ScheduleError("Your kitchen is not ready to publish. Save a draft instead.");
   const published=x.publish&&ready;
   const cycle=await tx.menuCycle.upsert({where:{kitchenId_startsOn_endsOn:{kitchenId:kitchen.id,startsOn:dates[0],endsOn:dates[6]}},create:{kitchenId:kitchen.id,name:"Week of "+x.target,startsOn:dates[0],endsOn:dates[6],status:published?"PUBLISHED":"DRAFT",publishedAt:published?new Date():null},update:{status:published?"PUBLISHED":"DRAFT",publishedAt:published?new Date():null}});
   await tx.menu.createMany({data:planned.map(({mealId,serviceDate,mealPeriod,deliveryTime})=>({kitchenId:kitchen.id,cycleId:cycle.id,mealId,serviceDate,mealPeriod,deliveryTime,stockCount:x.servings,isAvailable:published}))});
   if(published)await tx.meal.updateMany({where:{id:{in:planned.map(p=>p.mealId)},kitchenId:kitchen.id},data:{isAvailable:true}});
   return {count:planned.length,published};
  },{timeout:20000});
  return NextResponse.json({...result,message:result.count+" meal slots repeated. "+(result.published?"Your new week is live.":"Saved as draft. Review and publish when ready.")},{status:201});
 }catch(e){if(e instanceof ScheduleError||e instanceof DuplicateName)return NextResponse.json({error:e.message},{status:409});console.error("Weekly menu repeat failed",e instanceof Error?e.name:"");return serviceUnavailable();}
}
