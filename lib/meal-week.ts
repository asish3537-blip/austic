// ISO Monday to Sunday. Thursday determines the month for a crossing week.
export function mealWeek(days:readonly string[],locale:string){
 const dates=[...new Set(days)].sort().map(d=>new Date(d+"T00:00:00Z")).filter(d=>Number.isFinite(d.getTime()));
 if(!dates.length)return null;
 const month=new Intl.DateTimeFormat(locale,{month:"long",timeZone:"UTC"});
 const fmt=new Intl.DateTimeFormat(locale,{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"});
 const labels=new Set<string>();
 for(const d of dates){
  const thursday=new Date(d);thursday.setUTCDate(d.getUTCDate()+3-(d.getUTCDay()+6)%7);
  const week=Math.ceil(thursday.getUTCDate()/7);
  const label=locale.startsWith("hi")?"सप्ताह":locale.startsWith("or")?"ସପ୍ତାହ":"Week";
  labels.add(month.format(thursday)+" · "+label+" "+week.toLocaleString(locale));
 }
 const first=fmt.format(dates[0]),last=fmt.format(dates[dates.length-1]);
 return {title:[...labels].join(" / "),range:first===last?first:first+" – "+last};
}
