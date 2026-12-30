import fixture from "@/lib/qa-kitchen-tip-fixture.json";
import {razorpayConfig,razorpayRequest,validRazorpaySignature} from "@/lib/razorpay";
import {readBoundedBody} from "@/lib/request-body";
export const runtime="nodejs";export const dynamic="force-dynamic";
const response=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private,no-store"}});
type Row=Record<string,any>;
export async function GET(){return process.env.VERCEL_ENV==="preview"&&process.env.VERCEL_PROJECT_ID==="prj_rim1WSvdhDbQfQtki84kvQeyalX0"&&process.env.VERCEL_GIT_COMMIT_REF==="qa/mother-tip-provider-20261230"&&fixture.amountPaise===2000?response({qa:true,run:fixture.run,webhook:"ready"}):response({error:"Not found"},404);}
export async function POST(request:Request){
 if(process.env.VERCEL_ENV!=="preview"||process.env.VERCEL_PROJECT_ID!=="prj_rim1WSvdhDbQfQtki84kvQeyalX0"||process.env.VERCEL_GIT_COMMIT_REF!=="qa/mother-tip-provider-20261230"||!/^rzp_test_[A-Za-z0-9]+$/.test(razorpayConfig()?.id??"")||fixture.amountPaise!==2000)return response({error:"Not found"},404);
 const secret=process.env.RAZORPAY_WEBHOOK_SECRET;if(!secret)return response({error:"Not ready"},503);
 let raw:string;try{raw=await readBoundedBody(request,100000);}catch{return response({error:"Invalid body"},400);}
 if(!validRazorpaySignature(raw,request.headers.get("x-razorpay-signature")??"",secret))return response({error:"Invalid signature"},401);
 try{
  const event=JSON.parse(raw);const type=String(event.event);let pid="",refundId="";
  if(["payment.authorized","payment.captured"].includes(type)){const p=event.payload?.payment?.entity;if(p?.order_id!==fixture.providerOrderId)return response({received:true});pid=p.id;}
  else if(["refund.created","refund.processed","refund.failed"].includes(type)){const p=event.payload?.refund?.entity;pid=p?.payment_id;refundId=p?.id;}
  else return response({received:true});
  if(!/^pay_[A-Za-z0-9]+$/.test(pid))return response({error:"Invalid test payment"},400);
  const p=await razorpayRequest("payments/"+pid) as Row;if(p.order_id!==fixture.providerOrderId)return response({received:true});
  if(p.amount!==fixture.amountPaise||p.currency!=="INR")throw Error("Payment mismatch");
  if(refundId){if(!/^rfnd_[A-Za-z0-9]+$/.test(refundId))throw Error("Refund invalid");const r=await razorpayRequest("payments/"+pid+"/refunds/"+refundId) as Row;if(r.payment_id!==pid||r.amount!==fixture.amountPaise||r.receipt!=="tip-"+fixture.tipId)throw Error("Refund mismatch");console.log("QA_TIP_WEBHOOK_VERIFIED run="+fixture.run+" event="+type+" actual_refund="+r.status+" amount="+r.amount);}
  else console.log("QA_TIP_WEBHOOK_VERIFIED run="+fixture.run+" event="+type+" actual_payment="+p.status+" amount="+p.amount);
  return response({received:true,qa:true});
 }catch{return response({error:"Test reconciliation retry"},503);}
}
