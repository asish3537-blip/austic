import {readBoundedBody} from "@/lib/request-body";
import {validRazorpaySignature,razorpayConfig,razorpayRequest} from "@/lib/razorpay";
import {splitKitchenTip} from "@/lib/kitchen-tip-policy";
export const runtime="nodejs";
const order="order_UIHf7yVOt1dBeZ";
const reply=(state:string,status:number)=>Response.json({state},{status,headers:{"Cache-Control":"no-store"}});
export async function POST(req:Request){
 const cfg=razorpayConfig(),secret=process.env.RAZORPAY_WEBHOOK_SECRET;
 if(process.env.VERCEL_PROJECT_ID!=="prj_rim1WSvdhDbQfQtki84kvQeyalX0"||process.env.VERCEL_ENV!=="preview"||!cfg?.id.startsWith("rzp_test_")||!secret||Date.now()>Date.parse("2026-12-31T15:00:00Z"))return reply("closed",503);
 const raw=await readBoundedBody(req,100000);
 if(!validRazorpaySignature(raw,req.headers.get("x-razorpay-signature")||"",secret))return reply("invalid",401);
 try{
 const ev=JSON.parse(raw),p=ev.payload?.payment?.entity;
 if(!["payment.authorized","payment.captured"].includes(ev.event)||p?.order_id!==order)return reply("retry original receiver",503);
 if(!/^pay_[A-Za-z0-9]+$/.test(p.id)||p.currency!=="INR"||p.amount!==2000||!req.headers.get("x-razorpay-event-id"))return reply("mismatch",400);
 const actual=await razorpayRequest("payments/"+p.id) as Record<string,unknown>;
 if(actual.id!==p.id||actual.order_id!==order||actual.amount!==2000||actual.currency!=="INR"||actual.captured!==true||actual.amount_refunded!==2000||actual.status!=="refunded")return reply("unconfirmed",503);
 if(ev.event==="payment.captured"&&(p.captured!==true||p.status!=="captured"))return reply("capture mismatch",400);
 const s=splitKitchenTip(p.amount);
 if(s.kitchenPaise!==1800||s.platformPaise!==200)return reply("split mismatch",503);
 console.info("TIP174_SIGNED_DIRECT",ev.event,"verified_2000_refunded",req.headers.get("x-razorpay-event-id")?.replace(/[^a-zA-Z0-9]/g,"").slice(0,24));
 return reply("verified tip "+ev.event,200);
 }catch{return reply("retry",503)}
}