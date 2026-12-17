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
export function estimateDelivery(v:number[]){
 if(v.length!==16||v.some(n=>!Number.isFinite(n)||n<0||n>1000000))return null;
 const [food,km,base,included,extra,threshold,bonus,fixed,percent,platform,discount,cost,overhead,volume,days,target]=v;
 if(percent>100||bonus>100||!Number.isInteger(days)||days<1||days>31||!Number.isInteger(volume)||volume>10000||km>1000)return null;
 const p=(n:number)=>Math.round((n+Number.EPSILON)*100);
 const fare=p(base+Math.max(0,km-included)*extra);
 const premium=km>threshold?Math.round(fare*bonus/100):0;
 const rider=fare+premium,commission=p(fixed)+Math.round(p(food)*percent/100);
 const gross=commission+p(platform);
 const bill=p(food)+p(platform)+rider-p(discount);
 const unit=gross-p(discount)-p(cost);
 const monthly=unit*volume*days-p(overhead);
 if(bill<0||commission>p(food)||!Number.isSafeInteger(monthly*12))return null;
 return {bill:bill/100,kitchen:(p(food)-commission)/100,commission:commission/100,premium:premium/100,
  rider:rider/100,gross:gross/100,unit:unit/100,monthly:monthly/100,year:monthly*12/100,
  gap:Math.max(0,p(target)-unit)/100,breakEven:unit>0?Math.ceil(p(overhead)/(days*unit)):null};
}
