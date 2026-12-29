/** Delivery pricing policy. Inputs are integer paise; the base is the existing
 * customer delivery charge, not the rider fare or the kitchen contribution.
 * Grouping surcharge remains separate. Meal plans use the full booked food subtotal. */
export const MEAL_PLAN_DAILY_DELIVERY_CAP_PAISE = 1900;

export function deliveryValueDiscount({foodBasisPaise,customerDeliveryPaise,mealPlan,groupingSurchargePaise=0}: {
  foodBasisPaise:number; customerDeliveryPaise:number; mealPlan:boolean; groupingSurchargePaise?:number;
}) {
  for (const n of [foodBasisPaise,customerDeliveryPaise,groupingSurchargePaise]) {
    if (!Number.isSafeInteger(n)||n<0) throw new Error("Invalid pricing amount in paise");
  }
  const discountPercent=foodBasisPaise>50000?50:foodBasisPaise>30000?20:0;
  const cappedDeliveryPaise=mealPlan?Math.min(customerDeliveryPaise,MEAL_PLAN_DAILY_DELIVERY_CAP_PAISE):customerDeliveryPaise;
  const capSavingPaise=customerDeliveryPaise-cappedDeliveryPaise;
  // Integer calculation, round the savings half up without multiplying unsafe integers.
  const discountPaise=discountPercent===50?Math.round(cappedDeliveryPaise/2):discountPercent===20?Math.round(cappedDeliveryPaise/5):0;
  const netDeliveryPaise=cappedDeliveryPaise-discountPaise;
  const payableDeliveryPaise=netDeliveryPaise+groupingSurchargePaise;
  if(!Number.isSafeInteger(payableDeliveryPaise))throw new Error("Invalid delivery total");
  return {foodBasisPaise,discountPercent,capSavingPaise,discountPaise,cappedDeliveryPaise,netDeliveryPaise,groupingSurchargePaise,payableDeliveryPaise};
}

export const DELIVERY_VALUE_PRICING_VERSION=1;
export type DeliveryValueDiscount=ReturnType<typeof deliveryValueDiscount>;
/** The cap and value-tier saving are shared equally. Paustik absorbs an odd paisa. */
export function deliverySavingsFunding(saving:Pick<DeliveryValueDiscount,"capSavingPaise"|"discountPaise">){
  const total=saving.capSavingPaise+saving.discountPaise;
  if(!Number.isSafeInteger(total)||total<0)throw Error("Invalid delivery savings");
  const kitchenPaise=Math.floor(total/2);
  return {kitchenPaise,paustikPaise:total-kitchenPaise};
}
