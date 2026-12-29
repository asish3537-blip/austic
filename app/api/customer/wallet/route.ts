import {walletDisplayAmounts} from "@/lib/pilot-wallet-policy";
import {heldWallet} from "@/lib/asap-credit";
import {rewardsEnabled} from "@/lib/coin-rewards-policy";
import {coinAccount} from "@/lib/coin-account";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { rejectCrossOrigin, serviceUnavailable } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { walletBalance } from "@/lib/marketplace-rules";
import {depositConfig,createDeposit,confirmDeposit} from "@/lib/test-deposit";
import { checkoutFunds, PILOT_TOPUP_LIMIT } from "@/lib/pilot-wallet";
import { z } from "zod";

export const runtime = "nodejs";

export async function GET(request:Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "CUSTOMER" || user.status !== "ACTIVE") {
    return NextResponse.json({ error: "An active customer account is required." }, { status: 403 });
  }
  try {
    if (new URL(request.url).searchParams.get("summary") === "1") {
      const funds = await prisma.$transaction(tx => checkoutFunds(tx, user.id), {
        isolationLevel: "RepeatableRead"
      });
      return NextResponse.json({currency:"INR", balance:funds.available}, {
        headers: {"Cache-Control":"private, no-store"}
      });
    }
    // Read balances and order-backed rewards in one consistent snapshot.
    const before=new URL(request.url).searchParams.get("before");
    if(before&&!z.string().uuid().safeParse(before).success)return NextResponse.json({error:"Invalid cursor"},{status:400});
    if(before&&!await prisma.walletLedgerEntry.findFirst({where:{id:before,userId:user.id},select:{id:true}}))return NextResponse.json({error:"Invalid cursor"},{status:400});
    const [balance, entries, topups, starter, coins, held, priorTest] = await prisma.$transaction(async tx => Promise.all([
      walletBalance(tx, user.id),
      tx.walletLedgerEntry.findMany({ where: { userId: user.id }, orderBy: [{ createdAt: "desc" },{id:"desc"}], take: 21,include:{order:{select:{orderNumber:true}}},...(before?{cursor:{id:before},skip:1}:{}) }),
      tx.walletLedgerEntry.aggregate({ where: { userId: user.id, reference: { startsWith: "pilot-topup:" + user.id + ":" }, direction: "CREDIT" }, _sum: { amount: true } }),
      tx.walletLedgerEntry.findUnique({ where: { reference: "pilot-starter:" + user.id }, select: { id: true } }),
      coinAccount(tx,user.id),heldWallet(tx,user.id),
      tx.payment.findFirst({where:{provider:"razorpay",status:{in:["CAPTURED","REFUNDED","PARTIALLY_REFUNDED"]},order:{customerId:user.id},OR:[{idempotencyKey:{startsWith:"razorpay:test:"}},{idempotencyKey:{startsWith:"razorpay:order_"}}]},select:{id:true}}),
    ]), { isolationLevel: "RepeatableRead" });
    const testHistory = Boolean(starter || priorTest || Number(topups._sum.amount) > 0);
    const pilotEnabled = Boolean(depositConfig());
    const amounts = walletDisplayAmounts(request.headers.get("user-agent"), balance, held, testHistory && !pilotEnabled);
    return NextResponse.json({ currency: "INR", ...amounts,coins,rewardsEnabled:rewardsEnabled(),testHistory,next:entries.length>20?entries[19].id:null, pilot: { enabled: pilotEnabled, topUpRemaining: Math.max(0, PILOT_TOPUP_LIMIT - Number(topups._sum.amount ?? 0)), topUpLimit: PILOT_TOPUP_LIMIT }, entries: entries.slice(0,20).map((entry) => ({
      id: entry.id, direction: entry.direction, amount: Number(entry.amount), description: entry.description,
      createdAt: entry.createdAt.toISOString(), orderId: entry.orderId,orderNumber:entry.order?.orderNumber??null,
    })) }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Paustik customer wallet could not load.", error instanceof Error ? error.name : "unknown error");
    return serviceUnavailable();
  }
}

const deposit=z.discriminatedUnion("action",[
 z.object({action:z.literal("topup"),requestId:z.string().uuid(),amount:z.number().int().min(1).max(PILOT_TOPUP_LIMIT)}),
 z.object({action:z.literal("confirm"),order:z.string().regex(/^order_[a-zA-Z0-9]+$/),payment:z.string().regex(/^pay_[a-zA-Z0-9]+$/),signature:z.string().regex(/^[a-f0-9]{64}$/i)})
]);
export async function POST(request:Request){
 const blocked=rejectCrossOrigin(request);if(blocked)return blocked;
 const user=await getCurrentUser();
 if(!user||user.role!=="CUSTOMER"||user.status!=="ACTIVE")return NextResponse.json({error:"Customer sign-in required."},{status:403});
 if(!depositConfig())return NextResponse.json({error:"Wallet deposits are unavailable."},{status:409});
 const parsed=deposit.safeParse(await request.json().catch(()=>null));
 if(!parsed.success)return NextResponse.json({error:"Invalid test deposit."},{status:400});
 try{
   const x=parsed.data;
   const result=x.action==="topup"?await createDeposit(user.id,x.requestId,x.amount*100):await confirmDeposit(x.order,x.payment,{id:user.id,signature:x.signature});
   if(!result)return NextResponse.json({error:"Deposit not found."},{status:404});
   return NextResponse.json(result,{headers:{"Cache-Control":"private, no-store"}});
 }catch(e){
   const code=e instanceof Error?e.message:"";
   return NextResponse.json({error:code==="CREDIT_LIMIT"?"Test credit limit reached.":code==="TOO_MANY"?"Try again in 10 minutes.":"Could not confirm test deposit. Check wallet activity before retrying."},{status:code==="TOO_MANY"?429:409});
 }
}
