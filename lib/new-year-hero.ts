export type NewYearHeroRole="CUSTOMER"|"MOTHER"|"DELIVERY_AGENT"|"ADMIN";
export const NEW_YEAR_START="2027-01-01";
export const NEW_YEAR_END="2027-01-07";
export function newYearHeroActive(day?:string|Date):boolean{
 const date=typeof day==="string"?day:new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(day??new Date());
 return /^\d{4}-\d{2}-\d{2}$/.test(date)&&date>=NEW_YEAR_START&&date<=NEW_YEAR_END;
}
const greeting={id:"greeting",src:"/assets/workspace-promos/hd/greeting.webp",title:"Happy New Year 2027",copy:"Warm wishes from the Paustik Team",alt:"Happy New Year 2027. May this year bring you joy, good health and new beginnings. Warm wishes — Paustik Team."};
const launch={id:"launch",src:"/assets/new-year-2027/launch.webp",title:"A fresh start. A homemade meal.",copy:"Paustik · New Year, new beginnings",alt:"Paustik. 1 January 2027. A fresh start. A homemade meal. Pilot launch — explore meals from local Mother Kitchens. paustik.in."};
const kitchen={id:"mother-kitchen",src:"/assets/new-year-2027/mother-kitchen.webp",title:"From your kitchen, to new beginnings.",copy:"Empowering Mother Kitchens",alt:"Paustik. From your kitchen, to new beginnings. Empowering Mother Kitchens. Connecting neighbourhoods. Be part of our journey in 2027. paustik.in."};
export function newYearPosters(role:NewYearHeroRole){
 return role==="MOTHER"?[kitchen,greeting,launch]:role==="ADMIN"?[launch,greeting,kitchen]:[greeting,launch,kitchen];
}
