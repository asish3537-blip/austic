import { weeklyEarningsWhere } from "./partner-payout-eligibility";
import { weeklyPayoutCutoff } from "./weekly-payout-policy";
import { activePayoutStatuses,blockingPayout,rolePayoutWhere } from "@/lib/payout-request";
import {kitchenShare} from "./menu-price";
import { prisma } from "@/lib/prisma";
import { distanceMeters } from "@/lib/marketplace-rules";
import { DEFAULT_ESTIMATE_POLICY, routePay, estimateShares, type EstimatePolicy } from "@/lib/earnings-estimates";
export async function loadEstimatePolicy(): Promise<EstimatePolicy> {
  const p = await prisma.earningsEstimatePolicy.findFirst({ where: { isActive: true }, orderBy: { createdAt: "desc" } });
  return p ? { motherBasisPoints: p.motherBasisPoints, courierBase: Number(p.courierBase), includedKm: Number(p.includedKm), perKm: Number(p.perKm), courierCap: Number(p.courierCap) } : DEFAULT_ESTIMATE_POLICY;
}
export function orderDistance(kitchen: { latitude: unknown; longitude: unknown }, address: { latitude: unknown; longitude: unknown }) {
  if (kitchen.latitude == null || kitchen.longitude == null || address.latitude == null || address.longitude == null) return null;
  return distanceMeters({ latitude: Number(kitchen.latitude), longitude: Number(kitchen.longitude) }, { latitude: Number(address.latitude), longitude: Number(address.longitude) }) / 1000;
}
export async function loadPartnerIncome(userId: string, role: "MOTHER" | "DELIVERY_AGENT", days: number) {
  const since = new Date(Date.now() - days * 86400000), policy = await loadEstimatePolicy();
  const [orders, ledger, payouts, activePayouts, availableEarnings, tipTotals] = await Promise.all([
    prisma.order.findMany({ where: { orderNumber: { not: { startsWith: "TEST-LIFE-" } }, ...(role === "MOTHER" ? { mother: { userId } } : { delivery: { agent: { userId } } }), OR: [{ status: { notIn: ["DELIVERED", "CANCELLED", "FAILED"] } }, { scheduledFor: { gte: since } }, { delivery: { deliveredAt: { gte: since } } }] }, include: { kitchen: { select: { name: true, latitude: true, longitude: true } }, address: { select: { latitude: true, longitude: true } }, delivery: { select: { estimatedPayout: true, deliveredAt:true } } }, orderBy: { scheduledFor: "desc" } }),
    prisma.earning.findMany({ where: { userId, beneficiaryRole: role, currency: "INR", OR: [{createdAt:{gte:since}},{status:{in:["AVAILABLE","PENDING"]}}], order: { orderNumber: { not: { startsWith: "TEST-LIFE-" } } } }, orderBy: { createdAt: "desc" }, include: { order: { select: { orderNumber: true } } } }),
    prisma.payout.findMany({ where: { userId, currency: "INR", ...rolePayoutWhere(role), OR:[{requestedAt:{gte:since}},{processedAt:{gte:since}},{status:{in:[...activePayoutStatuses]}}] }, orderBy: { requestedAt: "desc" } }),
    prisma.payout.findMany({where:{userId,currency:"INR",status:{in:[...activePayoutStatuses]}},select:{idempotencyKey:true,status:true}}),
    prisma.earning.aggregate({where:weeklyEarningsWhere(userId,role),_sum:{netAmount:true,grossAmount:true,commissionAmount:true}}),
    role==="MOTHER"
     ?prisma.kitchenTip.aggregate({where:{beneficiaryId:userId,providerMode:"live",paymentStatus:"CAPTURED",disputedAt:null,refundRequestedAt:null,refundedPaise:0,payoutStatus:{in:["NONE","REQUESTED","CLAIMED"]}},_sum:{kitchenPaise:true}}).then(r=>r._sum.kitchenPaise??0)
     :prisma.riderTipPayment.aggregate({where:{riderId:userId,providerMode:"live",status:"CAPTURED_HELD",refundRequestedAt:null},_sum:{riderNetPaise:true}}).then(r=>r._sum.riderNetPaise??0),
  ]);
  const rows = orders.map(o => { const shares = estimateShares(Number(o.subtotal), Number(o.deliveryFee), orderDistance(o.kitchen, o.address), policy, o.delivery?.estimatedPayout == null ? null : Number(o.delivery.estimatedPayout)); return { id: o.id, orderNumber: o.orderNumber, kitchen: o.kitchen.name, status: o.status, scheduledFor: o.scheduledFor.toISOString(), estimate: role === "MOTHER" ? kitchenShare(o.policySnapshot,shares.mother) : o.delivery?.estimatedPayout!=null || ["DELIVERED","FAILED","CANCELLED"].includes(o.status)?shares.courier:routePay(shares.courier,false) }; });
  const entries = new Map(ledger.map(entry=>[entry.orderId,entry]));
  const completed = orders.filter(o=>o.status==="DELIVERED" && (o.delivery?.deliveredAt??o.scheduledFor)>=since)
    .map(o=>{
      const entry=entries.get(o.id);
      return {id:o.id,orderNumber:o.orderNumber,at:(o.delivery?.deliveredAt??o.scheduledFor).toISOString(),
        status:entry?.status??(o.paymentStatus==="CAPTURED"?"REVIEW":"CHECK_PAYMENT"),
        amount:entry?Number(entry.netAmount):null,commission:entry?Number(entry.commissionAmount):null,postDeliveryCommission:entry?Number(entry.postDeliveryCommissionAmount):null,
        gross:entry?Number(entry.grossAmount):null};
    }).sort((a,b)=>b.at.localeCompare(a.at));
  const total = (status: string) => ledger.filter(r => r.status === status).reduce((n,r) => n + Number(r.netAmount), 0);
  const midnight = new Date(Math.floor((Date.now()+19800000)/86400000)*86400000-19800000);
  const recordedSince = (start:number) => ledger.reduce((n,r)=>n+(r.status!=="REVERSED"&&r.createdAt.getTime()>=start?Number(r.netAmount):0),0);
  const todayRecorded=recordedSince(midnight.getTime()),weekRecorded=recordedSince(midnight.getTime()-6*86400000);
  const monthStart = new Date(new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }).slice(0,7) + "-01T00:00:00+05:30");
  const monthEnd = new Date(monthStart); monthEnd.setUTCMonth(monthEnd.getUTCMonth()+1);
  const monthRecorded = await prisma.earning.aggregate({ where: { userId, beneficiaryRole: role, currency:"INR", status: { not: "REVERSED" }, createdAt: { gte: monthStart }, order: { orderNumber: { not: { startsWith: "TEST-LIFE-" } } } }, _sum: { netAmount: true } });
  const weekStart=weeklyPayoutCutoff();
  const weekEarned=recordedSince(weekStart.getTime());
  const weekPaid=payouts.filter(p=>p.status==="PAID"&&p.processedAt&&p.processedAt>=weekStart)
    .reduce((n,p)=>n+Math.round(Number(p.amount)*100),0)/100;
  return {heldTipPaise:tipTotals,weekEarned,weekPaid, weekCutoff:weekStart.toISOString(), weeklyGross:Number(availableEarnings._sum.grossAmount??0), weeklyCommission:Number(availableEarnings._sum.commissionAmount??0), payoutRequestBlocked:blockingPayout(role,activePayouts), requestable:Number(availableEarnings._sum.netAmount??0), completed, todayRecorded,weekRecorded,monthRecorded: Number(monthRecorded._sum.netAmount ?? 0), monthBooked: rows.filter(row => !["CANCELLED", "FAILED"].includes(row.status) && new Date(row.scheduledFor) >= monthStart && new Date(row.scheduledFor) < monthEnd).reduce((sum,row) => sum+row.estimate,0), policy, days, currency: "INR", totals: { recorded: ledger.filter(r => r.status !== "REVERSED" && r.createdAt >= since).reduce((n,r) => n + Number(r.netAmount),0), available: total("AVAILABLE"), pending: total("PENDING"), payoutPaid: payouts.filter(p => p.status === "PAID" && p.processedAt && p.processedAt >= since).reduce((n,p) => n + Number(p.amount),0), completedEstimate: rows.filter(r => r.status === "DELIVERED").reduce((n,r) => n+r.estimate,0), futureEstimate: rows.filter(r => !["DELIVERED","FAILED","CANCELLED"].includes(r.status)).reduce((n,r) => n+r.estimate,0) }, rows: rows.slice(0,30), ledger: ledger.filter(r=>r.createdAt>=since).slice(0,20).map(r => ({ id:r.id,orderNumber:r.order.orderNumber,status:r.status,amount:Number(r.netAmount),at:r.createdAt.toISOString() })), payouts:payouts.slice(0,10).map(p => ({ id:p.id,status:p.status,amount:Number(p.amount),gross:p.grossAmount==null?null:Number(p.grossAmount),fees:p.commissionAmount==null?null:Number(p.commissionAmount),at:p.requestedAt.toISOString(),providerStatus:p.providerStatus,reference:p.providerPayoutId,utr:p.providerUtr,weekCutoff:p.weekCutoff?.toISOString()??null })) };
}
