import {NextResponse} from "next/server";
import {z} from "zod";
import {getCurrentUser} from "@/lib/auth";
import {rejectCrossOrigin} from "@/lib/http";
import {readBoundedBody} from "@/lib/request-body";
import {tipConfig} from "@/lib/rider-tips";
import {testTipWithdrawal} from "@/lib/rider-tip-test-withdrawal";
const target={id:z.string().uuid(),confirmed:z.literal(true)};
const schema=z.discriminatedUnion("action",[z.object({...target,action:z.literal("request"),destinationId:z.string().uuid()}).strict(),...(["settle","claim","paid","reject","reverse"] as const).map(action=>z.object({...target,action:z.literal(action)}).strict())]);
const reply=(data:object,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
export async function POST(request:Request){
 const blocked=rejectCrossOrigin(request);if(blocked)return blocked;
 const user=await getCurrentUser();if(!user||user.status!=="ACTIVE")return reply({error:"Sign in first."},403);
 if(!tipConfig())return reply({error:"Sandbox only."},503);
 const parsed=schema.safeParse(await readBoundedBody(request,1024).then(JSON.parse).catch(()=>null));if(!parsed.success)return reply({error:"Invalid sandbox request."},400);
 try{return reply(await testTipWithdrawal(user,parsed.data.action,parsed.data.id,"destinationId" in parsed.data?parsed.data.destinationId:undefined));}
 catch(e){return reply({error:"Sandbox action not allowed or payment requires review. No money was transferred."},e instanceof Error&&e.message==="FORBIDDEN"?403:409);}
}
