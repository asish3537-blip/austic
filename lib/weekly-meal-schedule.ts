export const DEFAULT_COOKING_LEAD_MINUTES = 60;
export const MAX_COOKING_LEAD_MINUTES = 360;
export const WEEKLY_PAYMENT_LEAD_HOURS = 4;

export function weeklyMealSchedule(deliveryAt: Date, cookingLeadMinutes = DEFAULT_COOKING_LEAD_MINUTES) {
  const cookingAt = new Date(deliveryAt.getTime() - cookingLeadMinutes * 60_000);
  const paymentDueAt = new Date(cookingAt.getTime() - WEEKLY_PAYMENT_LEAD_HOURS * 3_600_000);
  return { cookingAt, paymentDueAt };
}

export function weeklyPaymentExpired(paymentDueAt: Date | null, now = new Date()) {
  return paymentDueAt !== null && now.getTime() >= paymentDueAt.getTime();
}
