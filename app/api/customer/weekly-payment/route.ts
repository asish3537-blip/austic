import {bookingRefundState} from "@/lib/booking-refund-state";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { rejectCrossOrigin } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { razorpayConfig, razorpayRequest, validRazorpaySignature } from "@/lib/razorpay";
import { razorpayOrderReference, readRazorpayOrderReference } from "@/lib/razorpay-order-reference";
import { createWeeklyCheckout, recordWeeklyReceipt, weeklyCheckoutAvailable, weeklyCheckoutMode } from "@/lib/weekly-payment";

const inputSchema=z.discriminatedUnion("action",[
  z.object({action:z.literal("checkout"),subscriptionId:z.string().uuid()}),
  z.object({action:z.literal("reconcile"),subscriptionId:z.string().uuid()}),
  z.object({action:z.literal("confirm"),subscriptionId:z.string().uuid(),providerOrderId:z.string().regex(/^order_[A-Za-z0-9]+$/).optional(),paymentId:z.string().regex(/^pay_[A-Za-z0-9]+$/),signature:z.string().regex(/^[a-f0-9]{64}$/i)}),
]);
const headers={"Cache-Control":"private, no-store"};

export async function POST(request:Request) {
  const blocked=rejectCrossOrigin(request);
  if(blocked)return blocked;
  const user=await getCurrentUser();
  if(!user||user.role!=="CUSTOMER"||user.status!=="ACTIVE")return NextResponse.json({error:"An active customer account is required."},{status:403,headers});
  const mode=weeklyCheckoutMode();
  if(!mode || (mode==="test" && !user.email.endsWith("@paustik.invalid")))return NextResponse.json({error:"Weekly checkout is unavailable."},{status:503,headers});
  const input=inputSchema.safeParse(await request.json().catch(()=>null));
  if(!input.success)return NextResponse.json({error:"Check the payment request."},{status:400,headers});
  const {action,subscriptionId}=input.data;
  try {
    if(action==="checkout"){
      if(!weeklyCheckoutAvailable(user.email))return NextResponse.json({error:"Weekly checkout is unavailable."},{status:503,headers});
      return NextResponse.json(await createWeeklyCheckout(subscriptionId,user.id),{headers});
    }
    const local=await prisma.weeklyPayment.findFirst({where:{subscriptionId,subscription:{customerId:user.id},...(input.data.action==="confirm"&&input.data.providerOrderId?{providerOrderRef:razorpayOrderReference(mode,input.data.providerOrderId)}:{supersededAt:null})},select:{providerOrderRef:true,capturedAt:true,payments:{select:{order:{select:{status:true,paymentStatus:true}},sourceRefund:{select:{status:true}}}}}});
    const reference=readRazorpayOrderReference(local?.providerOrderRef,mode);
    if(!reference)return NextResponse.json({paid:false},{headers});
    if(input.data.action==="confirm"){
      const {paymentId,signature}=input.data;
      if(!validRazorpaySignature(reference+"|"+paymentId,signature,razorpayConfig()!.secret))return NextResponse.json({error:"Payment verification failed."},{status:400,headers});
      return NextResponse.json(await recordWeeklyReceipt(reference,paymentId)??{paid:false},{headers});
    }
    if(local?.capturedAt){
      const refund=bookingRefundState(local.payments);
      if(refund)return NextResponse.json(refund,{headers});
    }
    const result=await razorpayRequest("orders/"+encodeURIComponent(reference)+"/payments");
    const payment=result.items?.find((row:{status:string})=>row.status==="captured")
      ?? result.items?.find((row:{status:string})=>row.status==="authorized");
    return NextResponse.json(payment?await recordWeeklyReceipt(reference,payment.id)??{paid:false}:{paid:false},{headers});
  } catch (error) {
    if(error instanceof Error && error.message==="WEEKLY_PAYMENT_IN_PROGRESS"){
      return NextResponse.json({error:"The previous weekly payment is still being checked. Use Check status before trying again."},{status:409,headers});
    }
    return NextResponse.json({error:"Could not complete this weekly payment step. Check your orders before retrying."},{status:409,headers});
  }
}
