import { NextResponse } from "next/server";
import { readBoundedBody, RequestTooLarge } from "@/lib/request-body";
import { captureTopUp, requirePositivePayGateway } from "@/lib/positive-pay-topup";
import { validRazorpaySignature } from "@/lib/razorpay-signature";
import { prisma } from "@/lib/prisma";
export async function POST(request:Request){
  let config;try{config=requirePositivePayGateway();}catch{return NextResponse.json({error:"Test webhook disabled."},{status:503});}
  let raw:string;
  try{raw=await readBoundedBody(request,100000);}catch(error){return NextResponse.json({error:"Invalid webhook body."},{status:error instanceof RequestTooLarge?413:400});}
  if(!validRazorpaySignature(raw,request.headers.get("x-razorpay-signature")||"",config.webhook))return NextResponse.json({error:"Invalid signature."},{status:401});
  try{
    const event=JSON.parse(raw);
    if(event.event!=="payment.captured")return NextResponse.json({received:true});
    const p=event.payload?.payment?.entity;
    if(!/^order_[A-Za-z0-9]+$/.test(p?.order_id)||!/^pay_[A-Za-z0-9]+$/.test(p?.id))return NextResponse.json({error:"Invalid payment."},{status:400});
    // Ignore payments for other practice flows; this is a dedicated test route.
    const row=await prisma.positivePayTopUp.findUnique({where:{providerOrderId:p.order_id}});
    if(!row)return NextResponse.json({received:true});
    if(!(await captureTopUp(p.order_id,p.id)).paid)return NextResponse.json({error:"Capture pending."},{status:503});
    return NextResponse.json({received:true});
  }catch{return NextResponse.json({error:"Retry reconciliation."},{status:503});}
}
