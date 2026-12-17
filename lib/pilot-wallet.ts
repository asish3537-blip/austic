import {walletBalance} from "./marketplace-rules";
import {livePaymentKey,allowPilotCredit,needsLiveWalletReview} from "@/lib/pilot-wallet-policy";
import type { Prisma } from "@/app/generated/prisma/client";
export const PILOT_STARTER_CREDIT = 555;
export const PILOT_TOPUP_LIMIT = 500;
export function livePaymentMode(){return livePaymentKey(process.env.RAZORPAY_KEY_ID);}
export function pilotWalletEnabled() { return allowPilotCredit(process.env.PAUSTIK_PILOT_WALLET_ENABLED,process.env.RAZORPAY_KEY_ID); }
// Caller must hold the same customer wallet lock used by checkout and cancellation.
export async function ensurePilotWallet(tx: Prisma.TransactionClient, userId: string) {
  if(livePaymentMode()){
    const [pilotCredit,testPayment]=await Promise.all([
      tx.walletLedgerEntry.findFirst({where:{userId,OR:[{reference:{startsWith:"pilot-starter:"+userId}},{reference:{startsWith:"pilot-topup:"+userId+":"}}]},select:{id:true}}),
      tx.payment.findFirst({where:{provider:"razorpay",status:{in:["CAPTURED","REFUNDED","PARTIALLY_REFUNDED"]},order:{customerId:userId},OR:[{idempotencyKey:{startsWith:"razorpay:test:"}},{idempotencyKey:{startsWith:"razorpay:order_"}}]},select:{id:true}})
    ]);
    return needsLiveWalletReview(true,Boolean(pilotCredit),Boolean(testPayment));
  }
  if (!pilotWalletEnabled()) return;
  const reference = "pilot-starter:" + userId;
  if (await tx.walletLedgerEntry.findUnique({ where: { reference } })) return;
  await tx.walletLedgerEntry.create({ data: { userId, direction: "CREDIT", amount: PILOT_STARTER_CREDIT, currency: "INR", reference, description: "Pilot test credit · not a cash deposit", metadata: { testCredit: true, withdrawable: false, source: "PILOT_STARTER" } } });
}

/** Requires the customer wallet lock. Keep historical balances intact for review. */
export async function checkoutFunds(tx: Prisma.TransactionClient,userId:string){
  const review = Boolean(await ensurePilotWallet(tx,userId));
  return {review, available: review ? 0 : await walletBalance(tx,userId)};
}
