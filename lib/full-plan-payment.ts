// Opt-in marker preserves historical day-by-day reservations.
export function requiresFullPlanPayment(snapshot:unknown):boolean {
  return !!snapshot && typeof snapshot==="object" && "fullPlanPaymentVersion" in snapshot && snapshot.fullPlanPaymentVersion===1;
}
export function fullPlanDeadline(deadlines:Date[],now=new Date()):Date {
  return new Date(Math.min(now.getTime()+120*60_000,...deadlines.map(d=>d.getTime())));
}

export function combinedMeal(snapshot:unknown){
 return !!snapshot&&typeof snapshot==="object"&&"combinedMealVersion" in snapshot&&snapshot.combinedMealVersion===1;
}
