import {distanceFare,RIDER_GROSS_CAP_RUPEES} from "./delivery-fares";
export type EstimatePolicy = { motherBasisPoints: number; courierBase: number; includedKm: number; perKm: number; courierCap: number };
export const DEFAULT_ESTIMATE_POLICY: EstimatePolicy = { motherBasisPoints: 8000, courierBase: 9, includedKm: 2, perKm: 3, courierCap: RIDER_GROSS_CAP_RUPEES };
export const moneyPaise = (rupees: number) => Math.round(rupees * 100);
export function estimateShares(food: number, deliveryCharge: number, km: number | null, policy = DEFAULT_ESTIMATE_POLICY, acceptedCourierEstimate?: number | null) {
  const motherPaise = Math.round(moneyPaise(food) * policy.motherBasisPoints / 10000);
  const courierPaise = acceptedCourierEstimate != null ? moneyPaise(acceptedCourierEstimate) : km==null ? moneyPaise(Math.min(policy.courierBase,RIDER_GROSS_CAP_RUPEES)) : moneyPaise(distanceFare(km*1000));
  return { mother: motherPaise / 100, courier: courierPaise / 100, retained: (moneyPaise(food) + moneyPaise(deliveryCharge) - motherPaise - courierPaise) / 100, distanceKnown: km !== null };
}
export const incomeMoney = (value: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(value);

export function routePay(soloFare:number,additional:boolean,locked?:number|null){
 if(locked!=null)return locked;
 return additional ? 10 : Math.min(RIDER_GROSS_CAP_RUPEES,Math.max(19,soloFare));
}
export function batchPay(rows:{id:string;solo:number;locked:number|null}[],active:number){
 const sorted=[...rows].sort((a,b)=>b.solo-a.solo||a.id.localeCompare(b.id));
 const hasBase=active>0||rows.some(r=>r.locked!=null);
 return new Map(sorted.map((r,i)=>[r.id,routePay(r.solo,hasBase||i>0,r.locked)]));
}
