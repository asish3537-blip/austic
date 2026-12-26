export function serviceDay(now=Date.now()){
 const offset=330*60_000;
 const start=Math.floor((now+offset)/86400000)*86400000-offset;
 return {gte:new Date(start),lt:new Date(start+86400000)};
}
export function sameDay(date:Date,now=Date.now()){
 const day=serviceDay(now);
 return date>=day.gte && date<day.lt;
}
export const unpaidCutoff=(now:Date)=>new Date(now.getTime()-2*3600000);
