import {z} from "zod";
import {getCurrentUser} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {rejectCrossOrigin} from "@/lib/http";
import {acceptsPhotoKey} from "@/lib/asap-evidence";

const input=z.object({id:z.uuid(),key:z.string().length(64).optional()});
const headers={"Cache-Control":"private, no-store"};
const unavailable=()=>Response.json({error:"Photos unavailable."},{status:404,headers});

export async function POST(request:Request){
  const blocked=rejectCrossOrigin(request);
  if(blocked)return blocked;
  const parsed=input.safeParse(await request.json().catch(()=>null));
  if(!parsed.success)return unavailable();
  const {id,key}=parsed.data;
  const user=key?null:await getCurrentUser();
  if(!key && user?.status!=="ACTIVE")return unavailable();
  const row=await prisma.asapShipment.findUnique({where:{id},select:{
    id:true,senderId:true,updatedAt:true,status:true,handoverNonce:true,
    courier:{select:{userId:true,verificationStatus:true}}
  }});
  if(!row || row.status==="CANCELLED")return unavailable();
  const assigned=row.courier?.userId===user?.id && row.courier?.verificationStatus==="APPROVED";
  if(key ? !acceptsPhotoKey(row,key) : row.senderId!==user?.id && !assigned)return unavailable();
  const photos=await prisma.asapEvidence.findUnique({where:{shipmentId:id},select:{reference:true,pickup:true,pickupVerified:true,delivered:true,deliveredVerified:true}});
  if(!photos)return unavailable();
  return Response.json({reference:photos.reference,pickup:photos.pickup,pickupVerified:photos.pickupVerified,deliveredVerified:row.status==="DELIVERED"&&photos.deliveredVerified,delivered:row.status==="DELIVERED"?photos.delivered:null},{headers});
}
