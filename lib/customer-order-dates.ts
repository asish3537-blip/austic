import { indiaDate } from "@/lib/service-windows";

// Group by the scheduled *delivery* day in India, not by browser timezone or
// the date the reservation/payment was created.
export function groupCustomerOrdersByDate<T extends {id:string;scheduledFor:Date}>(orders:readonly T[], direction:"asc"|"desc"="asc"):Array<[string,T[]]> {
  const sorted=[...orders].sort((a,b)=>(direction==="asc"?1:-1)*(a.scheduledFor.getTime()-b.scheduledFor.getTime())||a.id.localeCompare(b.id));
  const groups=new Map<string,T[]>();
  for(const order of sorted){
    const day=indiaDate(order.scheduledFor);
    const list=groups.get(day)??[];
    list.push(order);groups.set(day,list);
  }
  return [...groups.entries()];
}

// Use the saved meal names and sum quantities when several orders share a date.
export function summarizeCustomerOrderMeals(orders:readonly {items:readonly {mealName:string;quantity:number}[]}[]):string {
  const totals=new Map<string,number>();
  for(const order of orders)for(const item of order.items){
    if(!item.mealName.trim())continue;
    totals.set(item.mealName,(totals.get(item.mealName)??0)+item.quantity);
  }
  return [...totals].map(([name,quantity])=>name+" · "+quantity+"×").join(" • ");
}
