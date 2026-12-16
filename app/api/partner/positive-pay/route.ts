import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { rejectCrossOrigin } from "@/lib/http";
import { getPartnerWithdrawal,reserveTestWithdrawal } from "@/lib/positive-pay-withdrawal";
import { positivePayTestMode } from "@/lib/positive-pay-mode";
const headers={"Cache-Control":"private, no-store"};
const schema=z.object({requestId:z.string().uuid(),amountPaise:z.number().int().min(1).max(100000000),destination:z.enum(["BANK","UPI"]),confirmSimulation:z.literal(true)});
export async function GET(){
  const user=await getCurrentUser();
  if(!user||user.status!=="ACTIVE"||(user.role!=="MOTHER"&&user.role!=="DELIVERY_AGENT"))return NextResponse.json({error:"Partner access required."},{status:403,headers});
  try{return NextResponse.json(await getPartnerWithdrawal(user.id,user.role),{headers});}catch{return NextResponse.json({error:"Could not load test withdrawals."},{status:503,headers});}
}
export async function POST(request:Request){
  const blocked=rejectCrossOrigin(request);if(blocked)return blocked;
  const user=await getCurrentUser();
  if(!user||user.status!=="ACTIVE"||(user.role!=="MOTHER"&&user.role!=="DELIVERY_AGENT"))return NextResponse.json({error:"Partner access required."},{status:403,headers});
  if(!positivePayTestMode())return NextResponse.json({error:"Test withdrawals disabled."},{status:503,headers});
  const x=schema.safeParse(await request.json().catch(()=>null));
  if(!x.success)return NextResponse.json({error:"Review and confirm the test withdrawal."},{status:400,headers});
  try{return NextResponse.json(await reserveTestWithdrawal(user.id,user.role,x.data.requestId,x.data.amountPaise,x.data.destination),{headers});}
  catch(error){
    const code=error instanceof Error?error.message:"";
    const errors:Record<string,string>={BELOW_MINIMUM:"Amount is below the configured minimum.",MINIMUM_NOT_CONFIGURED:"Admin has not configured the minimum.",INSUFFICIENT_BALANCE:"Amount exceeds available earnings.",REQUEST_CONFLICT:"Request conflicts with an existing withdrawal.",LEGACY_PAYOUT_REVIEW_REQUIRED:"Existing payout records need review."};
    return NextResponse.json({error:errors[code]||"Test withdrawal not confirmed. Refresh before retrying."},{status:409,headers});
  }
}
