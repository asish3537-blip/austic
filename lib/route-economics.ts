export const scenarios=[
 {name:"Single meal",values:[79,10,5,30,32,1,48,2,4,0,0,15000,26,30]},
 {name:"Grouped lunches",values:[79,10,5,20,48,3,48,2,4,0,0,15000,26,30]},
 {name:"ASAP tiffin",values:[0,0,0,49,49,1,0,2,4,0,0,15000,26,30]}
];
export function estimateRoute(values:number[]){
 if(values.length!==14||values.some(x=>!Number.isFinite(x)||x<0||x>1e7))return null;
 const [food,rate,fee,delivery,route,drops,cost,processing,support,promo,tax,fixed,days,orders]=values;
 if(rate>100||!Number.isInteger(drops)||drops<1||!Number.isInteger(days)||days<1||days>31||!Number.isInteger(orders)||promo>food+fee+delivery)return null;
 const round=(x:number)=>Math.round(x*100)/100;
 const commission=round(food*rate/100);
 const contribution=round(commission+fee+delivery-route/drops-processing-support-promo-tax);
 return {contribution,kitchen:round(food-commission-cost),bill:round(food+fee+delivery-promo),rider:round(route/drops),monthly:round(contribution*orders*days-fixed),target:contribution>0?Math.ceil(fixed/(days*contribution)):null};
}