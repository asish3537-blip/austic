import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { rejectCrossOrigin } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { positivePayTestMode } from "@/lib/positive-pay-mode";
import { captureTopUp, createTopUp, positivePayOverview, reconcileTopUp, refundUnusedTopUp, requirePositivePayGateway } from "@/lib/positive-pay-topup";
import { validRazorpaySignature } from "@/lib/razorpay-signature";
const headers={"Cache-Control":"private, no-store"};
const schema=z.discriminatedUnion("action",[
  z.object({action:z.literal("create"),requestId:z.string().uuid(),amountPaise:z.number().int().min(100).max(50000)}),
  z.object({action:z.literal("confirm"),id:z.string().uuid(),paymentId:z.string().regex(/^pay_[A-Za-z0-9]+$/),signature:z.string().regex(/^[a-f0-9]{64}$/i)}),
  z.object({action:z.literal("reconcile"),id:z.string().uuid()}),
  z.object({action:z.literal("refund"),id:z.string().uuid()})
]);
export async function GET(){
  const user=await getCurrentUser();
  if(!user||user.role!=="CUSTOMER"||user.status!=="ACTIVE")return NextResponse.json({error:"Active customer required."},{status:403,headers});
  try{return NextResponse.json(await positivePayOverview(user.id),{headers});}catch{return NextResponse.json({error:"Could not load Positive Pay."},{status:503,headers});}
}
export async function POST(request:Request){
  const blocked=rejectCrossOrigin(request);if(blocked)return blocked;
  const user=await getCurrentUser();
  if(!user||user.role!=="CUSTOMER"||user.status!=="ACTIVE")return NextResponse.json({error:"Active customer required."},{status:403,headers});
  if(!positivePayTestMode())return NextResponse.json({error:"Positive Pay Test is unavailable."},{status:503,headers});
  const parsed=schema.safeParse(await request.json().catch(()=>null));
  if(!parsed.success)return NextResponse.json({error:"Invalid Positive Pay request."},{status:400,headers});
  const x=parsed.data;
  try{
    if(x.action==="create")return NextResponse.json(await createTopUp(user.id,x.requestId,x.amountPaise),{headers});
    if(x.action==="refund")return NextResponse.json(await refundUnusedTopUp(user.id,x.id),{headers});
    if(x.action==="reconcile")return NextResponse.json(await reconcileTopUp(user.id,x.id),{headers});
    const c=requirePositivePayGateway();
    const row=await prisma.positivePayTopUp.findFirst({where:{id:x.id,userId:user.id}});
    if(!row?.providerOrderId||!validRazorpaySignature(row.providerOrderId+"|"+x.paymentId,x.signature,c.secret))return NextResponse.json({error:"Payment verification failed."},{status:400,headers});
    return NextResponse.json(await captureTopUp(row.providerOrderId,x.paymentId),{headers});
  }catch{return NextResponse.json({error:"Positive Pay step not confirmed. Check its status before retrying."},{status:409,headers});}
}
