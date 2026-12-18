import {createHash} from "node:crypto";

// Non-cash statement derived from one authenticated account and immutable order IDs.
// Never use this display total to authorize a debit or a payout.
export function customerCoins(orders: {id:string;orderNumber:string}[]) {
 const seen=new Set<string>();
 const awards=orders.flatMap(order=>{
  if(seen.has(order.id))return [];
  seen.add(order.id);
  const seed=createHash("sha256").update("paustik:coins:v1:"+order.id).digest().readUInt32BE();
  return [{orderNumber:order.orderNumber,coins:1+seed%100}];
 });
 const welcome=500;
 return {welcome,awards,total:awards.reduce((sum,a)=>sum+a.coins,welcome)};
}

export function coinStatement(earned:ReturnType<typeof customerCoins>,orders:{orderNumber:string;status:string;paymentStatus:string;policySnapshot:unknown}[]){
  const uses=orders.flatMap(o=>{
    const coins=(o.policySnapshot as {coinsUsed?:number}|null)?.coinsUsed;
    if(typeof coins!=="number"||!Number.isSafeInteger(coins)||coins<=0)return [];
    const released=o.status==="CANCELLED"||o.status==="FAILED"||o.paymentStatus==="REFUNDED";
    return [{orderNumber:o.orderNumber,coins,released,pending:!released&&o.status!=="DELIVERED"}];
  });
  const used=uses.reduce((sum,u)=>sum+(u.released?0:u.coins),0);
  return {...earned,total:Math.max(0,earned.total-used),uses,used};
}
// Allocate only against separately charged delivery, in chronological order.
export function coinSavings(available:number,delivery:number[]){
  if(!Number.isSafeInteger(available)||available<0)throw Error("Invalid coins");
  let left=available;
  const discounts=delivery.map(fee=>{
    const paise=Math.round(fee*100);
    if(!Number.isSafeInteger(paise)||paise<0)throw Error("Invalid delivery fee");
    const take=Math.min(left,paise);
    left-=take;
    return take/100;
  });
  return {discounts,discount:(available-left)/100};
}
