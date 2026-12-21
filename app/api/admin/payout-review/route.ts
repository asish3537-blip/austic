import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { rejectCrossOrigin,serviceUnavailable } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { lockWallet } from "@/lib/marketplace-rules";
import { eligibleEarningWhere,payoutRequestProvider,requestRole } from "@/lib/payout-request";
const schema=z.object({id:z.string().uuid(),action:z.enum(["release-earning","approve-request","reject-request"]),confirmed:z.literal(true)});
export async function POST(request:Request){
  const blocked=rejectCrossOrigin(request);if(blocked)return blocked;
  const admin=await getCurrentUser();if(!admin||admin.role!=="ADMIN"||admin.status!=="ACTIVE")return NextResponse.json({error:"Active admin access required."},{status:403});
  const parsed=schema.safeParse(await request.json().catch(()=>null));if(!parsed.success)return NextResponse.json({error:"Confirm the review action."},{status:400});
  const {id,action}=parsed.data;
  try {
    await prisma.$transaction(async tx=>{
      if(action==="release-earning"){
        const earning=await tx.earning.findUnique({where:{id}});if(!earning)throw new Error("CHANGED");
        await lockWallet(tx,earning.userId);
        const changed=await tx.earning.updateMany({where:{...eligibleEarningWhere,id,status:"PENDING",order:{...eligibleEarningWhere.order,ledgerEntries:{none:{category:"REFUND"}}}},data:{status:"AVAILABLE",availableAt:new Date()}});
        if(!changed.count)throw new Error("CHANGED");
        await tx.adminActivityLog.create({data:{adminId:admin.id,entityType:"EARNING",entityId:id,action:"EARNING_RELEASED_AFTER_MANUAL_RECONCILIATION",newValue:{status:"AVAILABLE",amount:Number(earning.netAmount)}}});
      }else{
        const payout=await tx.payout.findUnique({where:{id}});if(!payout||payout.provider!==payoutRequestProvider||payout.status!=="PENDING")throw new Error("CHANGED");
        await lockWallet(tx,payout.userId);
        const role=requestRole(payout.idempotencyKey);if(!role)throw new Error("CHANGED");
        if(action==="approve-request"){
          const balance=await tx.earning.aggregate({where:{...eligibleEarningWhere,userId:payout.userId,beneficiaryRole:role},_sum:{netAmount:true}});
          if(!balance._sum.netAmount||balance._sum.netAmount.lt(payout.amount))throw new Error("CHANGED");
        }
        const status=action==="approve-request"?"APPROVED":"CANCELLED";
        const changed=await tx.payout.updateMany({where:{id,status:"PENDING",provider:payoutRequestProvider},data:{status}});if(!changed.count)throw new Error("CHANGED");
        await tx.adminActivityLog.create({data:{adminId:admin.id,entityType:"PAYOUT",entityId:id,action:"PAYOUT_REQUEST_REVIEWED",newValue:{status,role,transferInitiated:false}}});
        await tx.notification.create({data:{userId:payout.userId,kind:"PAYMENT",title:status==="APPROVED"?"Payout request approved":"Payout request declined",body:status==="APPROVED"?"Your request is approved for future payment. No funds have been sent yet.":"Contact Paustik for further details."}});
      }
    });
    return NextResponse.json({message:"Review saved. No bank transfer was initiated."});
  }catch(e){if(e instanceof Error&&e.message==="CHANGED")return NextResponse.json({error:"The record or available balance changed. Refresh and review again."},{status:409});return serviceUnavailable();}
}
