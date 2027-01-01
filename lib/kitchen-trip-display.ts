/** Presentation only: the server quote remains the source of amounts and trip boundaries. */
export function groupKitchenTrips<T>(trips:readonly T[],key:(trip:T)=>string,name:(trip:T)=>string){
 const groups=new Map<string,{key:string;name:string;trips:T[]}>();
 for(const trip of trips){
  const id=key(trip);const previous=groups.get(id);
  if(previous)previous.trips.push(trip);
  else groups.set(id,{key:id,name:name(trip),trips:[trip]});
 }
 return [...groups.values()];
}
