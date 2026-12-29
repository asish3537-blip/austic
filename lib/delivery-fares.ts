// One gross fare per address/service date, independent of servings or distance.
export const RIDER_GROSS_CAP_RUPEES=29;
export function distanceFare(meters:number){
  if(!Number.isFinite(meters)||meters<0)throw Error("Invalid delivery distance");
  return RIDER_GROSS_CAP_RUPEES;
}
// Customer price is independent of gross rider compensation.
export function mealCustomerFarePaise(meters:number,configured?:number|null){
  if(!Number.isFinite(meters)||meters<0)throw Error("Invalid delivery distance");
  const band=meters<=2000?900:meters<=5000?1900:2900+900*Math.max(0,Math.ceil((meters-7000)/2000));
  if(configured!=null){
    if(!Number.isSafeInteger(configured)||configured<0)throw Error("Invalid delivery fee");
    return Math.min(band,configured);
  }
  return band;
}
export function sharedMealSnapshot(base:{kitchenNetPaise?:number;kitchenCommissionPaise?:number},km:number,customerCharge:number){
  const kitchenDeliveryPaise=distanceFare(km*1000)*50;
  const net=base.kitchenNetPaise??0;
  if(net<=kitchenDeliveryPaise)throw Error("Insufficient kitchen share for delivery");
  return {...base,kitchenNetPaise:net-kitchenDeliveryPaise,
    kitchenCommissionPaise:(base.kitchenCommissionPaise??0)+kitchenDeliveryPaise,
    kitchenDeliveryPaise,customerDeliveryPaise:Math.round(customerCharge*100),fareVersion:1};
}
// Only a locked additional stop qualifies. A discounted customer never receives
// more than their actual contribution. Split the usable savings equally.
export function groupSharePaise(snapshot:unknown,rule:unknown,paid:number){
  const s=snapshot as Record<string,unknown>|null,r=rule as Record<string,unknown>|null;
  if(s?.fareVersion!==1||r?.method!=="ROUTE_MIN19_EXTRA10"||r.additionalStop!==true||paid!==10)return 0;
  const solo=Number(r.soloPaise),k=Number(s.kitchenDeliveryPaise),c=Number(s.customerDeliveryPaise);
  if(![solo,k,c].every(Number.isSafeInteger)||solo<1900)return 0;
  return Math.max(0,Math.min(c,k,Math.floor((Math.min(solo,2*k)-1000)/2)));
}
