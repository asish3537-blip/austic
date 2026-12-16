import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { rejectCrossOrigin } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { positivePayTestMode } from "@/lib/positive-pay-mode";
import { resolveTestWithdrawal } from "@/lib/positive-pay-withdrawal";
const headers={"Cache-Control":"private, no-store"};
const schema=z.discriminatedUnion("action",[
  z.object({action:z.literal("policy"),motherMinimumPaise:z.number().int().min(1).max(100000000).nullable(),riderMinimumPaise:z.number().int().min(1).max(100000000).nullable(),pointsPerRupee:z.number().int().min(0).max(1000).nullable()}),
  z.object({action:z.literal("resolve"),id:z.string().uuid(),status:z.enum(["PAID","FAILED","REVERSED"])})
]);
export async function GET(){
  const user=await getCurrentUser();
  if(!user||user.role!=="ADMIN"||user.status!=="ACTIVE")return NextResponse.json({error:"Admin required."},{status:403,headers});
  if(!positivePayTestMode())return NextResponse.json({enabled:false},{headers});
  try{
    const [policy,payouts]=await Promise.all([prisma.positivePayPolicy.findUnique({where:{id:"test"}}),prisma.payout.findMany({where:{provider:"positive-pay-test-simulation"},orderBy:{requestedAt:"desc"},take:50,select:{id:true,amount:true,status:true,failureReason:true}})]);
    return NextResponse.json({enabled:true,policy,payouts:payouts.map(p=>({id:p.id,amountPaise:Number(p.amount.mul(100).toFixed(0)),status:p.failureReason==="SIMULATED_REVERSED"?"REVERSED":p.status}))},{headers});
  }catch{return NextResponse.json({error:"Test configuration unavailable."},{status:503,headers});}
}
export async function POST(request:Request){
  const blocked=rejectCrossOrigin(request);if(blocked)return blocked;
  const user=await getCurrentUser();
  if(!user||user.role!=="ADMIN"||user.status!=="ACTIVE")return NextResponse.json({error:"Admin required."},{status:403,headers});
  if(!positivePayTestMode())return NextResponse.json({error:"Test environment required."},{status:503,headers});
  const x=schema.safeParse(await request.json().catch(()=>null));if(!x.success)return NextResponse.json({error:"Invalid test settings."},{status:400,headers});
  try{
    if(x.data.action==="resolve")return NextResponse.json(await resolveTestWithdrawal(x.data.id,x.data.status),{headers});
    const {motherMinimumPaise,riderMinimumPaise,pointsPerRupee}=x.data;
    const data={motherMinimumPaise,riderMinimumPaise,pointsPerRupee};
    await prisma.$transaction(async tx=>{
      await tx.positivePayPolicy.upsert({where:{id:"test"},create:{id:"test",...data},update:data});
      await tx.adminActivityLog.create({data:{adminId:user.id,action:"POSITIVE_PAY_TEST_POLICY_CHANGED",entityType:"POSITIVE_PAY_POLICY",entityId:user.id,newValue:data}});
    });
    return NextResponse.json({saved:true},{headers});
  }catch{return NextResponse.json({error:"Test settings or event could not be saved."},{status:409,headers});}
}
