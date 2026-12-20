/** Money is expressed in paise. Reserve a rupee for the payment processor. */
export const ASAP_MIN_CONTRIBUTION_PAISE = 500;
export const ASAP_PAYMENT_COST_BUDGET_PAISE = 100;
export const ASAP_INTERNAL_FEE_PAISE = minimumDeliveryChargePaise(0, ASAP_PAYMENT_COST_BUDGET_PAISE);

export function minimumDeliveryChargePaise(deliveryCostPaise:number, otherCostPaise=0) {
  if (![deliveryCostPaise,otherCostPaise].every(value=>Number.isSafeInteger(value)&&value>=0)) {
    throw new Error("Invalid delivery cost.");
  }
  return deliveryCostPaise + otherCostPaise + ASAP_MIN_CONTRIBUTION_PAISE;
}

export function verifiedAsapContribution(feePaise:number, processorFeePaise:number) {
  return Number.isSafeInteger(processorFeePaise)&&processorFeePaise>=0&&
    feePaise-processorFeePaise>=ASAP_MIN_CONTRIBUTION_PAISE;
}

export const externalDeliveryProviders = [
  {id:"shiprocket",name:"Shiprocket Quick",enabled:false},
  {id:"transmate",name:"Transmate",enabled:false},
] as const;
