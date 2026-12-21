import { CANCELLATION_CUTOFF_HOURS } from "./marketplace-rules";

export function mealDayCutoff(scheduledFor: Date, weeklyPaymentDueAt?: Date | null) {
  return weeklyPaymentDueAt ?? new Date(scheduledFor.getTime() - CANCELLATION_CUTOFF_HOURS * 3_600_000);
}

export function canSkipMealDay(status: string, cutoff: Date, now: Date) {
  return (status === "ORDER_PLACED" || status === "CONFIRMED") && now < cutoff;
}
