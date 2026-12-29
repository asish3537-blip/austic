import { cancellationRefundSplit } from "./cancellation-refund-split";

type GroupFunding = {key:string;totalPaise:number;walletAppliedPaise:number;amountDuePaise:number};
type FundingState = "UNPAID"|"PENDING"|"CAPTURED"|"CANCELLED";
export type FundingGroup = GroupFunding & {state:FundingState};
type PaymentChoice = {kind:"total"}|{kind:"group";key:string};
type FundingAllocation = {key:string;walletPaise:number;gatewayPaise:number;totalPaise:number};
type PaymentPlan = {allocations:FundingAllocation[];gatewayPaise:number;walletPaise:number;totalPaise:number};
type BoundAttempt = PaymentPlan & {providerOrderId:string; capturedPaymentId:string|null};
type VerifiedCapture = {id:string;order_id:string;amount:number;currency:string;status:string;captured:boolean};
type ConfirmedRefund = {id:string;payment_id:string;amount:number;currency:string;status:string};

function money(n:number) {
  if (!Number.isSafeInteger(n)||n<0) throw new Error("Invalid payment amount.");
  return n;
}
const sum = (amounts:number[]) => amounts.reduce((a,b)=>money(a+money(b)),0);

/**
 * Derive obligations only from the stored, revalidated quote and durable
 * current funding state. A total payment must never claim a group with an
 * in-flight payment or a previously captured receipt.
 * Internal pure contract: caller MUST persist group claims atomically under
 * the customer lock before asking Razorpay to create an order.
 */
export function planCombinedPayment(groups:readonly FundingGroup[],choice:PaymentChoice):PaymentPlan {
  if(!groups.length||groups.length>50)throw new Error("Invalid checkout groups.");
  if(!choice||!["total","group"].includes(choice.kind))throw new Error("Invalid payment choice.");
  const keys=new Set<string>();
  for(const g of groups){
    if(!g.key||keys.has(g.key)||!["UNPAID","PENDING","CAPTURED","CANCELLED"].includes(g.state))throw new Error("Invalid checkout groups.");
    keys.add(g.key);
    if(sum([g.walletAppliedPaise,g.amountDuePaise])!==money(g.totalPaise))throw new Error("Funding does not balance.");
  }
  if(groups.some(g=>g.state==="PENDING"))throw new Error("A payment is already in progress. Reconcile it before retrying.");
  const unpaid=groups.filter(g=>g.state==="UNPAID");
  if(choice.kind==="group"&&groups.length<2)throw new Error("Pay the total for a single delivery.");
  const selected=choice.kind==="total"?unpaid:unpaid.filter(g=>g.key===choice.key);
  if(!selected.length)throw new Error("No unpaid delivery selected.");
  const allocations=selected.map(g=>({key:g.key,walletPaise:g.walletAppliedPaise,gatewayPaise:g.amountDuePaise,totalPaise:g.totalPaise})).sort((a,b)=>a.key.localeCompare(b.key));
  return {allocations,gatewayPaise:sum(allocations.map(a=>a.gatewayPaise)),walletPaise:sum(allocations.map(a=>a.walletPaise)),totalPaise:sum(allocations.map(a=>a.totalPaise))};
}

/**
 * Recheck persisted amounts before using shared provider references.
 */
function validateAttemptTotals(attempt:BoundAttempt) {
  const a=attempt.allocations;
  if(!a.length||new Set(a.map(v=>v.key)).size!==a.length||
    a.some(v=>sum([v.walletPaise,v.gatewayPaise])!==money(v.totalPaise))||
    sum(a.map(v=>v.gatewayPaise))!==attempt.gatewayPaise||
    sum(a.map(v=>v.walletPaise))!==attempt.walletPaise||
    sum(a.map(v=>v.totalPaise))!==attempt.totalPaise)throw new Error("Payment allocation is unbalanced.");
}
/**
 * Only call with provider evidence verified by a server-side signature check
 * AND payment lookup, never a client payload. The same captured provider ID
 * is idempotent; a different ID on the same attempt requires reconciliation.
 */
export function validateCombinedCapture(attempt:BoundAttempt,receipt:VerifiedCapture) {
  validateAttemptTotals(attempt);
  if(!attempt.gatewayPaise||!/^order_[A-Za-z0-9]+$/.test(attempt.providerOrderId)||
    receipt.order_id!==attempt.providerOrderId||!/^pay_[A-Za-z0-9]+$/.test(receipt.id)||
    receipt.currency!=="INR"||money(receipt.amount)!==attempt.gatewayPaise||
    receipt.status!=="captured"||receipt.captured!==true)throw new Error("Receipt does not match checkout.");
  if(attempt.capturedPaymentId&&attempt.capturedPaymentId!==receipt.id)throw new Error("Conflicting captured receipt. Reconcile before fulfilment.");
  return {paymentId:receipt.id,duplicate:attempt.capturedPaymentId===receipt.id,allocations:attempt.allocations};
}

/**
 * One cancellation refund per allocation, always to the original funding
 * sources. The caller must persist the unique group/refund reference and
 * immutable intent under the same lock before refunding; use the stored
 * provider payment ID for the provider refund request.
 */
export function planCombinedSourceRefund(attempt:BoundAttempt,groupKey:string,feePaise:number) {
  if(!attempt.capturedPaymentId||!/^pay_[A-Za-z0-9]+$/.test(attempt.capturedPaymentId)||!attempt.gatewayPaise)throw new Error("Payment capture is not verified.");
  const allocation=attempt.allocations.find(a=>a.key===groupKey);
  if(!allocation||attempt.allocations.filter(a=>a.key===groupKey).length!==1)throw new Error("Unknown delivery allocation.");
  // Validate persisted shared capture allocation before allowing any refund.
  validateAttemptTotals(attempt);
  if(!/^order_[A-Za-z0-9]+$/.test(attempt.providerOrderId))throw new Error("Payment capture is not verified.");
  const parts=cancellationRefundSplit(allocation.walletPaise,allocation.gatewayPaise,money(feePaise),"source");
  return {groupKey,paymentId:attempt.capturedPaymentId,...parts};
}

export function validateCombinedSourceRefund(intent:ReturnType<typeof planCombinedSourceRefund>,receipt:ConfirmedRefund,recordedRefundId:string|null) {
  if(!intent.gatewayPaise||receipt.payment_id!==intent.paymentId||
    !/^rfnd_[A-Za-z0-9]+$/.test(receipt.id)||receipt.currency!=="INR"||
    receipt.status!=="processed"||money(receipt.amount)!==intent.gatewayPaise)
    throw new Error("Refund does not match the original payment allocation.");
  if(recordedRefundId&&recordedRefundId!==receipt.id)throw new Error("Conflicting provider refund. Reconcile before crediting.");
  return {refundId:receipt.id,duplicate:recordedRefundId===receipt.id};
}
