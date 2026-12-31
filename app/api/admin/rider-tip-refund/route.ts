import {NextResponse} from "next/server";
import {z} from "zod";
import {getCurrentUser} from "@/lib/auth";
import {rejectCrossOrigin} from "@/lib/http";
import {readBoundedBody} from "@/lib/request-body";
import {tipConfig} from "@/lib/rider-tips";
import {decideRiderCredit,refundHeldTip} from "@/lib/rider-tip-refund";

const schema = z.object({id:z.string().uuid(),action:z.enum(["request","reconcile","approve_credit","reject_credit"]),confirmed:z.literal(true)}).strict();
const reply = (data:object,status=200) => NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
export async function POST(request:Request) {
  const blocked = rejectCrossOrigin(request); if (blocked) return blocked;
  const admin = await getCurrentUser();
  if (!admin || admin.role !== "ADMIN" || admin.status !== "ACTIVE") return reply({error:"Active admin required."},403);
  if (!tipConfig()) return reply({error:"Sandbox rider tip refunds are disabled."},503);
  const parsed = schema.safeParse(await readBoundedBody(request,1024).then(JSON.parse).catch(()=>null));
  if (!parsed.success) return reply({error:"Invalid refund or missing confirmation."},400);
  try {
    if(parsed.data.action==="approve_credit"||parsed.data.action==="reject_credit")return reply(await decideRiderCredit(parsed.data.id,admin.id,parsed.data.action==="approve_credit"));
    return reply(await refundHeldTip(parsed.data.id,admin.id,parsed.data.action));
  } catch {
    return reply({error:"Refund requires reconciliation. Do not send another refund."},409);
  }
}
