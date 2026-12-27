// Elapsed time after scheduled delivery, independent of the prepayment deadline.
export const OVERDUE_AFTER_MINUTES = 120;
export function overdueCutoff(now: Date) {
  return new Date(now.getTime() - OVERDUE_AFTER_MINUTES * 60_000);
}
