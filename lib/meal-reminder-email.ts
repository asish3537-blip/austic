export const paidMealReminderTitle = "Meal delivery reminder";

export function isCurrentPaidMealReminder(order:{
  paymentStatus:string;status:string;scheduledFor:Date;
}|null, now:Date) {
  return Boolean(order && order.paymentStatus==="CAPTURED" && order.scheduledFor>now
    && !["CANCELLED","FAILED","DELIVERED"].includes(order.status));
}
