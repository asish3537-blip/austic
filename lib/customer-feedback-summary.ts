type RatingRow={orderId:string;authorId:string;mealScore:number|null;deliveryScore:number|null;order:{customerId:string}};

// Summaries contain only numeric ratings, never customer names or order details.
// Deduplicate split food/rider ratings per order, and require a small cohort.
export function customerFeedbackSummary(rows:RatingRow[]){
 const verified=rows.filter(row=>row.authorId===row.order.customerId);
 const summarize=(kind:"mealScore"|"deliveryScore")=>{
  const byOrder=new Map<string,number>(),customers=new Set<string>();
  for(const r of verified){const score=r[kind];if(score!==null&&Number.isInteger(score)&&score>=1&&score<=5&&!byOrder.has(r.orderId)){byOrder.set(r.orderId,score);customers.add(r.authorId);}}
  if(customers.size<3)return null;
  return {count:byOrder.size,average:[...byOrder.values()].reduce((a,b)=>a+b,0)/byOrder.size};
 };
 return {food:summarize("mealScore"),delivery:summarize("deliveryScore")};
}
