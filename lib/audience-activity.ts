export function startOfIndiaDay(now:Date){
  const offset=330*60_000;
  return new Date(Math.floor((now.getTime()+offset)/86400000)*86400000-offset);
}

export function lastSignIn(recorded:Date|null,session?:Date){
  if(!session)return recorded;
  return !recorded||session>recorded?session:recorded;
}

export function summarizeActivity(rows: {customerId:string;status:string;_count:{_all:number}}[]){
  const activity=new Map<string,{placed:number;delivered:number}>();
  for(const row of rows){
    const summary=activity.get(row.customerId)??{placed:0,delivered:0};
    summary.placed+=row._count._all;
    if(row.status==="DELIVERED")summary.delivered+=row._count._all;
    activity.set(row.customerId,summary);
  }
  return activity;
}
