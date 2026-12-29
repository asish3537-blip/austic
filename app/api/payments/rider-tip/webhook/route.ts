import {NextResponse} from "next/server";
import {readBoundedBody} from "@/lib/request-body";
import {validRazorpaySignature} from "@/lib/razorpay-signature";
import {recordTipCapture,tipConfig} from "@/lib/rider-tips";
export async function POST(request:Request){
 const secret=process.env.RAZORPAY_TIP_WEBHOOK_SECRET;
 if(!secret||!tipConfig())return NextResponse.json({error:"Disabled."},{status:503});
 try{
  const raw=await readBoundedBody(request,100000);
  if(!validRazorpaySignature(raw,request.headers.get("x-razorpay-signature")??"",secret))return NextResponse.json({error:"Invalid signature."},{status:401});
  const event=JSON.parse(raw);
  if(event.event!=="payment.captured")return NextResponse.json({received:true});
  const p=event.payload?.payment?.entity;
  await recordTipCapture(p?.order_id,p?.id);
  return NextResponse.json({received:true});
 }catch{return NextResponse.json({error:"Tip capture requires reconciliation."},{status:503});}
}
