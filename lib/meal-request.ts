import type {quoteMealRequest} from "./combined-cart-pricing";
import {planCombinedPayment,validateCombinedCapture} from "./combined-cart-payment";

type Quote=ReturnType<typeof quoteMealRequest>;
type RequestSnapshot={
  revision:string;
  quote:Quote;
  approvals:ReadonlyMap<string,string>;
  status:"REQUESTED"|"PAYING"|"PAID"|"EXPIRED"|"CANCELLED"|"REVIEW";
  expiresAt:number;
};
function accepted(r:RequestSnapshot) {
  return !!r.revision && r.quote.groups.every(g=>r.approvals.get(g.kitchenId)===r.revision);
}
function current(r:RequestSnapshot,now:number) {
  return Number.isSafeInteger(now)&&Number.isSafeInteger(r.expiresAt)&&now<r.expiresAt;
}
// The authenticated kitchen ID must come from the server session.
// Project only counts and menu keys, never payment or address details.
export function kitchenDemand(r:RequestSnapshot,kitchenId:string,now:number) {
  const paid=r.status==="PAID";
  if(!paid&&(!current(r,now)||!["REQUESTED","PAYING"].includes(r.status)))return [];
  return r.quote.groups.filter(g=>g.kitchenId===kitchenId).map(g=>({
    scheduledFor:g.scheduledFor,paid,needsAcceptance:!paid&&r.approvals.get(kitchenId)!==r.revision,
    meals:g.lines.map(l=>({key:l.key,requested:paid?0:l.quantity,confirmed:paid?l.quantity:0}))
  }));
}
function funding(q:Quote) {
  const plan=planCombinedPayment(q.groups.map(g=>({...g,state:"UNPAID" as const})));
  if(plan.totalPaise!==q.totalPaise||plan.gatewayPaise!==q.amountDuePaise||
    plan.walletPaise!==q.walletAppliedPaise)throw Error("Reconcile quote");
  return plan;
}
export function openPayment(r:RequestSnapshot,now:number) {
  if(r.status!=="REQUESTED"||!current(r,now)||!accepted(r))throw Error("Payment unavailable");
  return funding(r.quote);
}
// Decision only. Caller must lock the parent and stock, verify provider
// evidence and commit ledger, wallet, children and outbox atomically.
export function captureDecision(r:RequestSnapshot,now:number,
  attempt:Parameters<typeof validateCombinedCapture>[0] & {revision:string},
  receipt:Parameters<typeof validateCombinedCapture>[1],lockedWalletPaise:number,stockHeld:boolean) {
  const verified=validateCombinedCapture(attempt,receipt);
  if(attempt.revision!==r.revision||!accepted(r))return "REVIEW";
  const plan=funding(r.quote);
  if(plan.allocations.length!==attempt.allocations.length||plan.allocations.some((a,i)=>{
    const b=attempt.allocations[i];
    return a.key!==b.key||a.walletPaise!==b.walletPaise||a.gatewayPaise!==b.gatewayPaise;
  }))return "REVIEW";
  if(verified.duplicate)return r.status==="PAID"?"DUPLICATE":"REVIEW";
  return r.status==="PAYING"&&current(r,now)&&stockHeld&&lockedWalletPaise===plan.walletPaise?"CONFIRM":"REVIEW";
}
