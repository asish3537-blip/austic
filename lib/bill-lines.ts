// A quote may be from a previous version. Never infer tax included in menu prices.
export function separateCharges(q:{platformFee?:number;subtotal:number;deliveryFee:number;discount:number;total:number}){
  const paise=(value:number)=>Math.round(value*100);
  if(paise(q.total)!==paise(q.subtotal)+paise(q.platformFee??0)+paise(q.deliveryFee)-paise(q.discount))return null;
  return {platform:q.platformFee??0,gstAdded:0,demand:0};
}
