import {NextResponse} from "next/server";
import {z} from "zod";
import {getCurrentUser} from "@/lib/auth";
import {rejectCrossOrigin} from "@/lib/http";
import {readBoundedBody,RequestTooLarge} from "@/lib/request-body";
import {kitchenTips,TipError} from "@/lib/kitchen-tips";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const uuid=z.string().uuid(),confirmed=z.literal(true);
const input=z.discriminatedUnion("action",[
 z.object({action:z.literal("checkout"),orderId:uuid,amountPaise:z.number().int().min(100).max(50000)}).strict(),
 z.object({action:z.literal("confirm"),orderId:uuid,paymentId:z.string().regex(/^pay_[A-Za-z0-9]+$/).max(80),signature:z.string().regex(/^[a-f0-9]{64}$/i)}).strict(),
 z.object({action:z.literal("reconcile"),orderId:uuid}).strict(),
 z.object({action:z.literal("request_refund"),orderId:uuid,reason:z.string().trim().min(3).max(240),credit:z.literal("purchase-only-v1").optional(),confirmed}).strict(),
 z.object({action:z.literal("request_payout"),id:uuid,upi:z.string().max(180),confirmed}).strict(),
 z.object({action:z.literal("inspect"),id:uuid,confirmed}).strict(),
 z.object({action:z.literal("claim_payout"),id:uuid,beneficiaryName:z.string().trim().min(3).max(80),settlementReference:z.string().trim().min(12).max(35),amountPaise:z.number().int().positive(),verifiedFundsPaise:z.number().int().positive().max(2000000000),confirmed}).strict(),
 z.object({action:z.literal("bank_receipt"),id:uuid,kind:z.enum(["PAYMENT","NO_DEBIT","REVERSAL"]),reference:z.string().trim().min(12).max(35),amountPaise:z.number().int().positive(),confirmed}).strict(),
 z.object({action:z.enum(["approve_credit","reject_payout","approve_refund","reject_refund","retry_refund","check_payment"]),id:uuid,confirmed}).strict(),
]);
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
const failure=(e:unknown)=>e instanceof TipError?reply({error:e.message},e.status):reply({error:"Tip could not be reconciled. Check its status before retrying."},503);
export async function GET(request:Request){
 const a=await getCurrentUser();if(!a||a.role!=="CUSTOMER"||a.status!=="ACTIVE")return reply({error:"Access denied."},403);
 const id=uuid.safeParse(new URL(request.url).searchParams.get("orderId"));if(!id.success)return reply({error:"Invalid order."},400);
 try{return reply(await kitchenTips.status(a,id.data));}catch(e){return failure(e);}
}
export async function POST(request:Request){
 const blocked=rejectCrossOrigin(request);if(blocked)return blocked;
 const a=await getCurrentUser();if(!a||a.status!=="ACTIVE")return reply({error:"Access denied."},403);
 let raw:string;try{raw=await readBoundedBody(request,2048);}catch(e){return reply({error:"Invalid request body."},e instanceof RequestTooLarge?413:400);}
 let json:unknown;try{json=JSON.parse(raw);}catch{return reply({error:"Invalid request."},400);}
 const parsed=input.safeParse(json);if(!parsed.success)return reply({error:"Invalid tip request."},400);
 const d=parsed.data;
 try{
  switch(d.action){
   case "checkout":return reply(await kitchenTips.checkout(a,d.orderId,d.amountPaise));
   case "confirm":return reply({tip:await kitchenTips.confirm(a,d.orderId,d.paymentId,d.signature)});
   case "reconcile":return reply({tip:await kitchenTips.reconcile(a,d.orderId)});
   case "request_refund":return reply({tip:await kitchenTips.requestRefund(a,d.orderId,d.reason,d.credit==="purchase-only-v1")});
   case "request_payout":return reply({tip:await kitchenTips.requestPayout(a,d.id,d.upi)});
   case "inspect":return reply(await kitchenTips.adminInspect(a,d.id));
   case "claim_payout":return reply(await kitchenTips.claimPayout(a,d.id,d));
   case "bank_receipt":return reply({tip:await kitchenTips.bankReceipt(a,d.id,d.kind,d.reference,d.amountPaise)});
   default:return reply({tip:await kitchenTips.adminAction(a,d.id,d.action)});
  }
 }catch(e){return failure(e);}
}
