import {heldWallet} from "./asap-credit";
import {walletBalance} from "./marketplace-rules";
import {livePaymentKey,allowPilotCredit,needsLiveWalletReview} from "@/lib/pilot-wallet-policy";
import type { Prisma } from "@/app/generated/prisma/client";
export const PILOT_TOPUP_LIMIT = 500;
export function livePaymentMode(){return livePaymentKey(process.env.RAZORPAY_KEY_ID);}
export function pilotWalletEnabled() { return (process.env.VERCEL_ENV==="preview"||(!process.env.VERCEL_ENV&&process.env.NODE_ENV!=="production")) && allowPilotCredit(process.env.PAUSTIK_PILOT_WALLET_ENABLED,process.env.RAZORPAY_KEY_ID); }
// Caller must hold the same customer wallet lock used by checkout and cancellation.
export async function ensurePilotWallet(tx: Prisma.TransactionClient, userId: string) {
  if(livePaymentMode()||!pilotWalletEnabled()){
    const [pilotCredit,testPayment]=await Promise.all([
      tx.walletLedgerEntry.findFirst({where:{userId,OR:[{reference:{startsWith:"pilot-starter:"+userId}},{reference:{startsWith:"pilot-topup:"+userId+":"}}]},select:{id:true}}),
      tx.payment.findFirst({where:{provider:"razorpay",status:{in:["CAPTURED","REFUNDED","PARTIALLY_REFUNDED"]},order:{customerId:userId},OR:[{idempotencyKey:{startsWith:"razorpay:test:"}},{idempotencyKey:{startsWith:"razorpay:order_"}}]},select:{id:true}})
    ]);
    return needsLiveWalletReview(true,Boolean(pilotCredit),Boolean(testPayment));
  }
  return false;
}

/** Requires the customer wallet lock. Keep historical balances intact for review. */
export async function checkoutFunds(tx: Prisma.TransactionClient,userId:string){
  const review = Boolean(await ensurePilotWallet(tx,userId));
  if(review)return {review,available:0};
  const [balance,held]=await Promise.all([walletBalance(tx,userId),heldWallet(tx,userId)]);
  return {review,available:Math.max(0,Math.round((balance-held)*100)/100)};
}
