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
