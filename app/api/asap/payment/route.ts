import {NextResponse} from "next/server";
import {z} from "zod";
import {getCurrentUser} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {rejectCrossOrigin} from "@/lib/http";
import {razorpayRequest,validRazorpaySignature} from "@/lib/razorpay";
import {lockAsapFee,liveAsapPaymentConfig,recordAsapFeeReceipt,releasePaidAsapOffer} from "@/lib/asap-service-payment";
import {lockWallet} from "@/lib/marketplace-rules";
import {checkoutFunds} from "@/lib/pilot-wallet";
import {scheduleEntityPush} from "@/lib/web-push";

const inputSchema=z.discriminatedUnion("action",[
  z.object({action:z.literal("checkout"),id:z.string().uuid()}),
  z.object({action:z.literal("wallet"),id:z.string().uuid()}),
  z.object({action:z.literal("reconcile"),id:z.string().uuid()}),
  z.object({action:z.literal("confirm"),id:z.string().uuid(),paymentId:z.string().regex(/^pay_[A-Za-z0-9]+$/),signature:z.string().regex(/^[a-f0-9]{64}$/i)})
]);
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store"}});

export async function POST(request:Request){
  const blocked=rejectCrossOrigin(request);if(blocked)return blocked;
  const user=await getCurrentUser();
  if(user?.status!=="ACTIVE"||!["CUSTOMER","MOTHER"].includes(user.role))return reply({error:"Active sender account required."},403);
  const parsed=inputSchema.safeParse(await request.json().catch(()=>null));
  if(!parsed.success)return reply({error:"Invalid payment request."},400);
  const input=parsed.data;
  const config=liveAsapPaymentConfig();
  try{
    const row=await prisma.asapShipment.findFirst({where:{id:input.id,senderId:user.id}});
    if(!row||row.serviceFeePaise<=0)return reply({error:"Delivery unavailable."},404);
    if(row.serviceFeeCapturedAt)return reply({paid:true,refunded:Boolean(row.serviceFeeRefundedAt)});
    if(input.action==="confirm"||input.action==="reconcile"){
      if(!config||!row.serviceFeeOrderId)return reply({paid:false});
      if(input.action==="confirm"){
        if(!validRazorpaySignature(row.serviceFeeOrderId+"|"+input.paymentId,input.signature,config.secret))return reply({error:"Payment verification failed."},400);
        return reply(await recordAsapFeeReceipt(row.serviceFeeOrderId,input.paymentId));
      }
      const list=await razorpayRequest("orders/"+encodeURIComponent(row.serviceFeeOrderId)+"/payments");
      const captured=list.items?.find((p:{status:string})=>p.status==="captured");
      return reply(captured?await recordAsapFeeReceipt(row.serviceFeeOrderId,captured.id):{paid:false});
    }
    if(input.action==="checkout"&&!config)return reply({error:"Live online fee checkout is temporarily unavailable. Use eligible Paustik Pay credit or contact support."},409);
    const result=await prisma.$transaction(async tx=>{
      await lockAsapFee(tx,row.id);
      const current=await tx.asapShipment.findUniqueOrThrow({where:{id:row.id}});
      if(current.serviceFeeCapturedAt)return {paid:true,refunded:Boolean(current.serviceFeeRefundedAt)};
      if(current.status!=="FEE_PENDING")throw Error("This booking is no longer awaiting payment.");
      if(input.action==="wallet"){
        if(current.serviceFeeOrderId)throw Error("An online payment is already open. Check that payment instead.");
        await lockWallet(tx,user.id);
        const funds=await checkoutFunds(tx,user.id);
        if(Math.round(funds.available*100)<current.serviceFeePaise)throw Error("Insufficient eligible Paustik Pay balance. Use online payment.");
        await tx.walletLedgerEntry.create({data:{userId:user.id,reference:"asap-fee:"+current.id,direction:"DEBIT",amount:current.serviceFeePaise/100,currency:"INR",description:"ASAP service fee",metadata:{shipmentId:current.id}}});
        const paid=await tx.asapShipment.update({where:{id:current.id},data:{serviceFeeCapturedAt:new Date(),serviceFeeProcessorPaise:0}});
        await releasePaidAsapOffer(tx,paid);
        return {paid:true,notify:true};
      }
      let providerOrderId=current.serviceFeeOrderId;
      if(!providerOrderId){
        const remote=await razorpayRequest("orders",{amount:current.serviceFeePaise,currency:"INR",receipt:current.id,partial_payment:false});
        if(!/^order_[A-Za-z0-9]+$/.test(remote.id)||remote.amount!==current.serviceFeePaise||remote.currency!=="INR")throw Error("Invalid checkout response.");
        providerOrderId=remote.id as string;
        await tx.asapShipment.update({where:{id:current.id},data:{serviceFeeOrderId:providerOrderId}});
      }
      return {key:config!.id,providerOrderId,amount:current.serviceFeePaise,currency:"INR"};
    },{timeout:20000});
    if("notify" in result&&result.notify)scheduleEntityPush([row.id]);
    return reply(result);
  }catch(error){
    return reply({error:error instanceof Error?error.message:"Could not verify ASAP fee. Check payment before retrying."},409);
  }
}
