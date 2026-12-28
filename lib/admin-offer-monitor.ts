import type { Prisma } from "@/app/generated/prisma/client";
import { fulfilmentFilter } from "./cod";
import { serviceDay } from "./meal-dispatch-day";

// A monitoring queue, not a promise that any particular courier is eligible.
// Count orders (not declines), including kitchen-specific offers. No mutations.
export function declinedOfferReviewFilter(now = new Date()): Prisma.OrderWhereInput {
  return {
    orderNumber: { not: { startsWith: "TEST-" } },
    customer: { email: { not: { endsWith: "@paustik.invalid" } } },
    scheduledFor: serviceDay(now.getTime()),
    status: { in: ["CONFIRMED", "PREPARING", "READY_FOR_PICKUP"] },
    bulkDeliveryRequest: null,
    courierDeclines: { some: {} },
    AND: [
      fulfilmentFilter,
      { OR: [{ delivery: null }, { delivery: { is: { agentId: null, acceptedAt: null, status: "ASSIGNED" } } }] },
    ],
  };
}

// Shared definitions keep the dashboard and order desk counts consistent.
export const pendingPaymentFilter = {
  paymentStatus:"PENDING",status:{notIn:["DELIVERED","FAILED","CANCELLED"]},
  orderNumber:{not:{startsWith:"TEST-"}},customer:{email:{not:{endsWith:"@paustik.invalid"}}}
} satisfies Prisma.OrderWhereInput;
export const pendingCancellationFilter = {
  status:"PENDING",user:{email:{not:{endsWith:"@paustik.invalid"}}},
  OR:[{orderId:null},{order:{is:{orderNumber:{not:{startsWith:"TEST-"}},customer:{email:{not:{endsWith:"@paustik.invalid"}}}}}}]
} satisfies Prisma.CancellationRequestWhereInput;
export const pendingMealChangeFilter = {
  status:"PENDING",requester:{email:{not:{endsWith:"@paustik.invalid"}}},
  order:{orderNumber:{not:{startsWith:"TEST-"}},customer:{email:{not:{endsWith:"@paustik.invalid"}}}}
} satisfies Prisma.MealChangeRequestWhereInput;
