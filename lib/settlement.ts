// All fees are calculated once per delivery on food before coupons.
export function splitFood(food: number) {
  const gross = Math.round(food * 100);
  if (!Number.isSafeInteger(gross) || gross <= 0) throw Error("Invalid food amount");
  const variable = Math.round(gross / 20);
  const kitchenCommissionPaise = Math.min(gross, 500 + variable);
  return { kitchenNetPaise: gross - kitchenCommissionPaise, kitchenCommissionPaise, platformFeePaise: Math.min(900, 200 + variable) };
}
export function snapshotFee(snapshot: unknown, key: "platformFeePaise" | "kitchenCommissionPaise" = "platformFeePaise") {
  const fee = (snapshot as Record<string,unknown> | null)?.[key];
  return typeof fee === "number" && Number.isSafeInteger(fee) && fee >= 0 ? fee / 100 : 0;
}
export function retainedValue(total:number, tax:number, kitchen:number|null, rider:number|null) {
  if(kitchen === null || rider === null) return null;
  return (Math.round(total*100)-Math.round(tax*100)-Math.round(kitchen*100)-Math.round(rider*100))/100;
}
