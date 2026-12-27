export function livePaymentKey(keyId:string|undefined){return /^rzp_live_[A-Za-z0-9]+$/.test(keyId?.trim()||"");}
export function allowPilotCredit(flag:string|undefined,keyId:string|undefined){return flag==="true"&&/^rzp_test_[A-Za-z0-9]+$/.test(keyId?.trim()||"");}
export function needsLiveWalletReview(live:boolean,pilotCredit:boolean,capturedTestPayment:boolean){return live&&(pilotCredit||capturedTestPayment);}

// Build 30 labels "balance" as spendable and "held" as on hold. Other clients
// handle review separately. This adapter only formats the read response.
export function walletDisplayAmounts(agent:string|null, balance:number, held:number, review:boolean) {
  const available = Math.max(0, Math.round((balance - held) * 100) / 100);
  if (review && agent === "Paustik-Android/2.1.6") {
    return {balance:0, held:Math.max(held, Math.round(balance * 100) / 100)};
  }
  return {balance:available, held};
}
