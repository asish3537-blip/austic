import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { rejectCrossOrigin,serviceUnavailable } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { lockWallet } from "@/lib/marketplace-rules";
import { activePayoutStatuses,blockingPayout,eligibleEarningWhere,payoutRequestProvider,payoutRolePrefix } from "@/lib/payout-request";

export async function POST(request:Request) {
  const blocked=rejectCrossOrigin(request);if(blocked)return blocked;
  const user=await getCurrentUser();
  if(!user||user.status!=="ACTIVE"||(user.role!=="MOTHER"&&user.role!=="DELIVERY_AGENT"))return NextResponse.json({error:"Active partner access required."},{status:403});
  const role=user.role;
  try {
    const payout=await prisma.$transaction(async tx=>{
      await lockWallet(tx,user.id);
      const profile=role==="MOTHER"?await tx.motherProfile.findUnique({where:{userId:user.id},select:{verificationStatus:true}}):await tx.deliveryAgentProfile.findUnique({where:{userId:user.id},select:{verificationStatus:true}});
      if(profile?.verificationStatus!=="APPROVED")throw new Error("VERIFY");
      const existing=await tx.payout.findMany({where:{userId:user.id,currency:"INR",status:{in:[...activePayoutStatuses]}},select:{idempotencyKey:true,status:true}});
      if(blockingPayout(role,existing))throw new Error("EXISTS");
      const available=await tx.earning.aggregate({where:{...eligibleEarningWhere,userId:user.id,beneficiaryRole:role},_sum:{netAmount:true}});
      const amount=available._sum.netAmount;
      if(!amount||!amount.gt(0))throw new Error("NO_BALANCE");
      // The request records the current reviewed balance. It never sends funds or marks earnings paid.
      return tx.payout.create({data:{userId:user.id,amount,currency:"INR",status:"PENDING",provider:payoutRequestProvider,idempotencyKey:payoutRolePrefix(role)+randomUUID()}});
    });
    return NextResponse.json({id:payout.id,status:payout.status,message:"Payout requested for review. No bank transfer has been made."},{status:201});
  }catch(e){
    const code=e instanceof Error?e.message:"";
    if(code==="VERIFY")return NextResponse.json({error:"Your partner profile needs approval first."},{status:409});
    if(code==="EXISTS")return NextResponse.json({error:"You already have a payout under review."},{status:409});
    if(code==="NO_BALANCE")return NextResponse.json({error:"No approved available earnings. Pending deliveries must be reviewed first."},{status:409});
    return serviceUnavailable();
  }
}
