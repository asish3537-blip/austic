export type RefundPreference = "source" | "wallet";

// All arithmetic is in paise. Wallet-funded value cannot be paid out as cash.
// Fees are deducted from the online part first, and the total cannot exceed paid value.
export function cancellationRefundSplit(walletPaise:number, paidPaise:number, feePaise:number, preference:RefundPreference) {
  if (![walletPaise,paidPaise,feePaise].every(x=>Number.isSafeInteger(x)&&x>=0)) throw new Error("REFUND_REVIEW");
  const fee=Math.min(walletPaise+paidPaise,feePaise);
  const total=walletPaise+paidPaise-fee;
  const wallet=preference==="wallet"?total:Math.min(walletPaise,total);
  return {walletPaise:wallet,gatewayPaise:total-wallet,totalPaise:total,feePaise:fee};
}
