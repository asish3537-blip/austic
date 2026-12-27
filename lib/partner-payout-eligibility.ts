import type { Prisma } from "@/app/generated/prisma/client";
import { eligibleEarningWhere } from "./payout-request";
import { weeklyPayoutCutoff } from "./weekly-payout-policy";
export function weeklyEarningsWhere(userId:string,role:"MOTHER"|"DELIVERY_AGENT",cutoff=weeklyPayoutCutoff(),payoutId:string|null=null):Prisma.EarningWhereInput {
 return {...eligibleEarningWhere,userId,beneficiaryRole:role,payoutId,order:{
  ...eligibleEarningWhere.order,
  delivery:{status:"DELIVERED",deliveredAt:{lt:cutoff}},
  ledgerEntries:{none:{OR:[{category:"REFUND"},{reference:{startsWith:"dispute:"}}]}},
  payments:{none:{OR:[{sourceRefund:{isNot:null}},{status:{in:["REFUNDED","PARTIALLY_REFUNDED"]}},{provider:"razorpay",idempotencyKey:{startsWith:"razorpay:test:"}},{provider:"razorpay",idempotencyKey:{startsWith:"razorpay:order_"}},{weeklyPayment:{providerOrderRef:{startsWith:"razorpay:test:"}}},{weeklyPayment:{providerOrderRef:{startsWith:"razorpay:order_"}}},{status:"CAPTURED",provider:{in:["mock","not_configured"]}}]}},
 }};
}
