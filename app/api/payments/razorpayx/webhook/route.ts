import {payoutEvent} from "@/lib/payout-event";
import {readBoundedBody,RequestTooLarge} from "@/lib/request-body";
import {payoutConfig} from "@/lib/razorpayx";
import {prisma} from "@/lib/prisma";
import {payoutRequestProvider} from "@/lib/payout-request";
import {reconcilePartnerPayout} from "@/lib/partner-payout-transfer";

export async function POST(request:Request){
  const config=payoutConfig(), secret=process.env.RAZORPAYX_WEBHOOK_SECRET;
  if(!config||!secret)return new Response(null,{status:503});
  let event;
  try{
    event=payoutEvent(await readBoundedBody(request,100_000),request.headers.get("x-razorpay-signature")??"",secret);
  }catch(error){
    return new Response(null,{status:error instanceof RequestTooLarge?413:error instanceof Error&&error.message==="BAD_SIGNATURE"?401:400});
  }
  if(event){
    try{
      const row=await prisma.payout.findFirst({where:{id:event.id,provider:payoutRequestProvider,
        providerScope:config.scope,status:{in:["PROCESSING","PAID"]}},select:{providerPayoutId:true}});
      if(row){
        if(row.providerPayoutId&&row.providerPayoutId!==event.providerId)return new Response(null,{status:409});
        await reconcilePartnerPayout(event.id,event.providerId);
      }
    }catch{return new Response(null,{status:503});}
  }
  return new Response(null,{status:204});
}
