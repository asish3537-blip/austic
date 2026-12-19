import {NextResponse} from "next/server";
import {getCurrentUser} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {rejectCrossOrigin,serviceUnavailable} from "@/lib/http";
import {readBoundedBody} from "@/lib/request-body";
import {deliveryReleaseInput} from "@/lib/delivery-release-policy";
import {releaseDelivery,DeliveryReleaseError} from "@/lib/delivery-release";
import {scheduleEntityPush} from "@/lib/web-push";
import {scheduleCourierOffers} from "@/lib/courier-offers";
import {z} from "zod";
export const runtime="nodejs";
const headers={"Cache-Control":"private, no-store"};
export async function POST(request:Request,context:{params:Promise<{deliveryId:string}>}){
  const blocked=rejectCrossOrigin(request);if(blocked)return blocked;
  const user=await getCurrentUser();
  if(!user||user.status!=="ACTIVE"||user.role!=="DELIVERY_AGENT")return NextResponse.json({error:"Active courier access required.",code:"COURIER_ACCESS_REQUIRED"},{status:403,headers});
  const {deliveryId}=await context.params;
  const input=deliveryReleaseInput.safeParse(await readBoundedBody(request,2048).then(JSON.parse).catch(()=>null));
  if(!z.string().uuid().safeParse(deliveryId).success||!input.success)return NextResponse.json({error:"Choose a reason. Add details for Other.",code:"INVALID_RELEASE_REASON"},{status:400,headers});
  try{
    const agent=await prisma.deliveryAgentProfile.findUnique({where:{userId:user.id},select:{id:true,verificationStatus:true}});
    if(!agent||agent.verificationStatus!=="APPROVED")return NextResponse.json({error:"Courier approval required.",code:"COURIER_NOT_APPROVED"},{status:403,headers});
    const result=await releaseDelivery(deliveryId,user.id,agent.id,input.data);
    if(!result.replayed){scheduleEntityPush([result.orderId]);if(result.released)scheduleCourierOffers([result.orderId],{reofferAt:result.reofferAt});}
    return NextResponse.json(result,{headers});
  }catch(error){if(error instanceof DeliveryReleaseError)return NextResponse.json({error:"The delivery changed or is no longer assigned to you. Refresh your jobs.",code:error.code},{status:error.status,headers});return serviceUnavailable();}
}
