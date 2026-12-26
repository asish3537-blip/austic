import {routePay} from "./earnings-estimates";
export function menuPrice(kitchen:number,margin=8,rider=routePay(0,false),other=0){
 if(![kitchen,rider,other,margin].every(Number.isFinite)||margin<0||margin>=100||kitchen<=0||rider<0||other<0)throw Error("Invalid menu inputs");
 return Math.ceil(Math.round((kitchen+rider+other)*100)/(100-margin));
}
// Remove the old bundled rider allowance only for standard published menus.
// Existing orders and custom food prices keep their stored amounts.
export function foodOnlyPrice(meal:{price:unknown;kitchenNet?:unknown}){
 const listed=Number(meal.price),net=Number(meal.kitchenNet);
 return net>0&&listed===menuPrice(net)?menuPrice(net,8,0):listed;
}
export function mealSnapshot(net:unknown,qty:number){
 return net==null?{}:{kitchenNetPaise:Math.round(Number(net)*100)*qty};
}
export function kitchenShare(snapshot:unknown,fallback:number){
 if(!snapshot||typeof snapshot!=="object"||!("kitchenNetPaise" in snapshot))return fallback;
 const n=snapshot.kitchenNetPaise;
 return typeof n==="number"&&Number.isSafeInteger(n)&&n>=0?n/100:fallback;
}
export function includedDelivery(food:number,included?:boolean){
 return !!included||Math.round(food*100)>=20000;
}
