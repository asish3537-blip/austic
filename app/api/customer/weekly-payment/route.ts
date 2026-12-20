import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { rejectCrossOrigin } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { razorpayConfig, razorpayRequest, validRazorpaySignature } from "@/lib/razorpay";
import { readRazorpayOrderReference } from "@/lib/razorpay-order-reference";
import { createWeeklyCheckout, recordWeeklyReceipt, weeklyCheckoutAvailable } from "@/lib/weekly-payment";

const inputSchema=z.discriminatedUnion("action",[
  z.object({action:z.literal("checkout"),subscriptionId:z.string().uuid()}),
  z.object({action:z.literal("reconcile"),subscriptionId:z.string().uuid()}),
  z.object({action:z.literal("confirm"),subscriptionId:z.string().uuid(),paymentId:z.string().regex(/^pay_[A-Za-z0-9]+$/),signature:z.string().regex(/^[a-f0-9]{64}$/i)}),
]);
const headers={"Cache-Control":"private, no-store"};

export async function POST(request:Request) {
  const blocked=rejectCrossOrigin(request);
  if(blocked)return blocked;
  const user=await getCurrentUser();
  if(!user||user.role!=="CUSTOMER"||user.status!=="ACTIVE")return NextResponse.json({error:"An active customer account is required."},{status:403,headers});
  if(!weeklyCheckoutAvailable()||!user.email.endsWith("@paustik.invalid"))return NextResponse.json({error:"Weekly Test checkout is unavailable."},{status:503,headers});
  const input=inputSchema.safeParse(await request.json().catch(()=>null));
  if(!input.success)return NextResponse.json({error:"Check the payment request."},{status:400,headers});
  const {action,subscriptionId}=input.data;
  try {
    if(action==="checkout")return NextResponse.json(await createWeeklyCheckout(subscriptionId,user.id),{headers});
    const local=await prisma.weeklyPayment.findFirst({where:{subscriptionId,subscription:{customerId:user.id}},select:{providerOrderRef:true}});
    const reference=readRazorpayOrderReference(local?.providerOrderRef,"test");
    if(!reference)return NextResponse.json({paid:false},{headers});
    if(input.data.action==="confirm"){
      const {paymentId,signature}=input.data;
      if(!validRazorpaySignature(reference+"|"+paymentId,signature,razorpayConfig()!.secret))return NextResponse.json({error:"Payment verification failed."},{status:400,headers});
      return NextResponse.json(await recordWeeklyReceipt(reference,paymentId)??{paid:false},{headers});
    }
    const result=await razorpayRequest("orders/"+encodeURIComponent(reference)+"/payments");
    const captured=result.items?.find((row:{status:string})=>row.status==="captured");
    return NextResponse.json(captured?await recordWeeklyReceipt(reference,captured.id)??{paid:false}:{paid:false},{headers});
  } catch {
    return NextResponse.json({error:"Could not complete this weekly Test payment step. Check your orders before retrying."},{status:409,headers});
  }
}
