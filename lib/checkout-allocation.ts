import {toPaise} from "./weekly-payout-policy";

// Inputs are authoritative INR decimals. Allocate only whole paise, never round a bad quote.
export function allocateCredit(total:number, available:number, skip=false){
  const price=toPaise(total), balance=toPaise(available);
  const applied=skip?0:Math.min(price,balance);
  return {walletApplied:applied/100,amountDue:(price-applied)/100,remaining:(balance-applied)/100};
}
