import type { Prisma } from "@/app/generated/prisma/client";

export type PartnerRole = "MOTHER" | "DELIVERY_AGENT";
export const payoutRequestProvider = "paustik_request";
export const activePayoutStatuses = ["PENDING","APPROVED","PROCESSING"] as const;
export const payoutRolePrefix = (role:PartnerRole) => "paustik-payout:"+role+":";
export function requestRole(key:string|null) {
  if(key?.startsWith(payoutRolePrefix("MOTHER")))return "MOTHER";
  if(key?.startsWith(payoutRolePrefix("DELIVERY_AGENT")))return "DELIVERY_AGENT";
  return null;
}
export function rolePayoutWhere(role:PartnerRole):Prisma.PayoutWhereInput {
  return {idempotencyKey:{startsWith:payoutRolePrefix(role)},provider:payoutRequestProvider};
}
// A legacy payout with unknown attribution blocks a new request until reviewed.
export function blockingPayout(role:PartnerRole, rows:{idempotencyKey:string|null;status:string}[]) {
  return rows.some(row=>activePayoutStatuses.some(s=>s===row.status) && (requestRole(row.idempotencyKey)===null||requestRole(row.idempotencyKey)===role));
}
export const eligibleEarningWhere = {currency:"INR",status:"AVAILABLE",netAmount:{gt:0},order:{status:"DELIVERED",paymentStatus:"CAPTURED",orderNumber:{not:{startsWith:"TEST-"}},customer:{email:{not:{endsWith:"@paustik.invalid"}}}}} satisfies Prisma.EarningWhereInput;
