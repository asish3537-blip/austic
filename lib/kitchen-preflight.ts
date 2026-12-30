type Slot = {mealId:string; name:string; mealPeriod?:string; serviceDate:string};
const key=(name:string)=>name.trim().replace(/\s+/g," ").toLowerCase();
export function scheduled(dish:Pick<Slot,"mealId"|"name"|"mealPeriod">,slots:Slot[],dates:string[]){
 return slots.some(s=>dates.includes(s.serviceDate)&&s.mealPeriod===dish.mealPeriod&&
  (s.mealId===dish.mealId||key(s.name)===key(dish.name)));
}
export function nextEmptyMonday(end:string,today:string,occupied:string[]){
 const d=new Date(end+"T00:00:00Z");
 if(!Number.isFinite(d.getTime())||d.getUTCDay()!==0)return "";
 d.setUTCDate(d.getUTCDate()+1);
 const taken=new Set(occupied);
 while(d.toISOString().slice(0,10)<today||taken.has(d.toISOString().slice(0,10)))d.setUTCDate(d.getUTCDate()+7);
 return d.toISOString().slice(0,10);
}
export function mondayOf(date:Date){
 const d=new Date(date);
 d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);
 return d.toISOString().slice(0,10);
}
export function hasOwnRider(riders:{own:boolean;approved:boolean}[]){
 return riders.some(r=>r.own&&r.approved);
}
