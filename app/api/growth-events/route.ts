import {z} from "zod";
import {prisma} from "@/lib/prisma";
import {growthEvents,growthChannels} from "@/lib/growth-metrics";
import {rejectCrossOrigin} from "@/lib/http";
import {readBoundedBody} from "@/lib/request-body";
import {indiaDate} from "@/lib/service-windows";

const eventSchema=z.object({event:z.enum(growthEvents),channel:z.enum(growthChannels)}).strict();

export async function POST(request:Request){
  const blocked=rejectCrossOrigin(request);
  if(blocked)return blocked;
  const payload=await readBoundedBody(request,300).then(JSON.parse).catch(()=>null);
  const parsed=eventSchema.safeParse(payload);
  if(!parsed.success)return new Response(null,{status:400});
  const day=new Date(indiaDate()+"T00:00:00.000Z");
  const {event,channel}=parsed.data;
  try {
    await prisma.growthDailyEvent.upsert({
      where:{day_channel_event:{day,channel,event}},
      create:{day,channel,event,total:1},
      update:{total:{increment:1}},
    });
    return new Response(null,{status:204});
  } catch {
    return new Response(null,{status:503});
  }
}
