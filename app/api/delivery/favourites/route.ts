import {NextResponse} from "next/server";
import {z} from "zod";
import {getCurrentUser} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {rejectCrossOrigin,serviceUnavailable} from "@/lib/http";
import {favouriteKinds,riderFavouriteTarget,riderFavouriteKey,type FavouriteKind} from "@/lib/rider-favourites";
import type {Prisma} from "@/app/generated/prisma/client";
const deliverySelect={id:true,deliveredAt:true,order:{select:{id:true,kitchenId:true,customerId:true,kitchen:{select:{name:true}},items:{select:{mealName:true,quantity:true}},scheduledFor:true}}} satisfies Prisma.DeliverySelect;
type Row=Prisma.DeliveryGetPayload<{select:typeof deliverySelect}>;
const summary=(row:Row)=>({deliveryId:row.id,kitchen:row.order.kitchen.name,meals:row.order.items.map(i=>i.quantity+" × "+i.mealName).join(", "),date:(row.deliveredAt??row.order.scheduledFor).toISOString()});
const input=z.object({deliveryId:z.string().uuid(),kind:z.enum(favouriteKinds),favorite:z.boolean()});
class FavouriteError extends Error{}
async function rider(){
 const user=await getCurrentUser();
 if(!user||user.role!=="DELIVERY_AGENT"||user.status!=="ACTIVE")return null;
 return prisma.deliveryAgentProfile.findUnique({where:{userId:user.id},select:{id:true}});
}
export async function GET(request:Request){
 try{
  const agent=await rider();if(!agent)return NextResponse.json({error:"Delivery partner access required."},{status:403});
  const raw=Number(new URL(request.url).searchParams.get("page")??1),page=Number.isSafeInteger(raw)&&raw>0&&raw<=1000?raw:1;
  const where={agentId:agent.id,status:"DELIVERED" as const,order:{status:"DELIVERED" as const}};
  const [rows,saved,count]=await Promise.all([
   prisma.delivery.findMany({where,select:deliverySelect,orderBy:[{deliveredAt:"desc"},{id:"desc"}],take:25,skip:(page-1)*25}),
   prisma.riderFavourite.findMany({where:{agentId:agent.id,delivery:where},orderBy:{createdAt:"desc"},take:100,select:{kind:true,targetId:true,delivery:{select:deliverySelect}}}),
   prisma.delivery.count({where})
  ]);
  const keys=new Set(saved.map(f=>riderFavouriteKey(f.kind as FavouriteKind,f.targetId)));
  // Only derived flags, meal names and kitchen names leave the server. No customer identifiers or contact/address records.
  return NextResponse.json({page,pages:Math.max(1,Math.ceil(count/25)),history:rows.map(row=>({...summary(row),favorites:favouriteKinds.filter(kind=>keys.has(riderFavouriteKey(kind,riderFavouriteTarget(kind,row.order))))})),favorites:saved.map(f=>({kind:f.kind,...summary(f.delivery)}))},{headers:{"Cache-Control":"private, no-store"}});
 }catch(e){console.error("Rider favourites load failed",e instanceof Error?e.name:"");return serviceUnavailable();}
}
export async function POST(request:Request){
 const blocked=rejectCrossOrigin(request);if(blocked)return blocked;
 const parsed=input.safeParse(await request.json().catch(()=>null));if(!parsed.success)return NextResponse.json({error:"Choose a completed delivery and favourite type."},{status:400});
 try{
  const agent=await rider();if(!agent)return NextResponse.json({error:"Delivery partner access required."},{status:403});
  const x=parsed.data;
  await prisma.$transaction(async tx=>{
   await tx.$queryRaw`SELECT id FROM paustik_marketplace.delivery_agent_profiles WHERE id=${agent.id}::uuid FOR UPDATE`;
   const row=await tx.delivery.findFirst({where:{id:x.deliveryId,agentId:agent.id,status:"DELIVERED",order:{status:"DELIVERED"}},select:deliverySelect});
   if(!row)throw new FavouriteError("Only your own completed deliveries can be saved.");
   const key={agentId:agent.id,kind:x.kind,targetId:riderFavouriteTarget(x.kind,row.order)};
   if(x.favorite){
    const exists=await tx.riderFavourite.findUnique({where:{agentId_kind_targetId:key},select:{agentId:true}});
    if(!exists&&await tx.riderFavourite.count({where:{agentId:agent.id}})>=100)throw new FavouriteError("You have 100 favourites. Remove one before saving another.");
    await tx.riderFavourite.upsert({where:{agentId_kind_targetId:key},create:{...key,deliveryId:row.id},update:{deliveryId:row.id}});
   }else await tx.riderFavourite.deleteMany({where:key});
  });
  return NextResponse.json({saved:x.favorite});
 }catch(e){if(e instanceof FavouriteError)return NextResponse.json({error:e.message},{status:409});console.error("Rider favourites save failed",e instanceof Error?e.name:"");return serviceUnavailable();}
}
