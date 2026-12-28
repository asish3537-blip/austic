// Presentation only. All authoritative food, delivery, wallet and settlement values stay unchanged.
// Split once per scheduled delivery (not per serving), with any odd paisa remaining itemized.
export function splitDeliveryDisplay(deliveryFee:number){
  const paise=Math.round(deliveryFee*100);
  if(!Number.isSafeInteger(paise)||paise<0)throw Error("Invalid delivery fee");
  const included=Math.floor(paise/2);
  return {included:included/100,itemized:(paise-included)/100};
}
export function mealDisplaySubtotal(food:number,deliveryContribution:number|undefined,quantity=1){
  return (Math.round(food*100)*quantity+Math.round((deliveryContribution??0)*100))/100;
}
export function mealDeliveryDisplay(food:number[],delivery:number[]){
  if(food.length!==delivery.length)throw Error("Invalid delivery breakdown");
  const lines=food.map((amount,index)=>{
    const {included,itemized}=splitDeliveryDisplay(delivery[index]);
    return {food:amount,menu:mealDisplaySubtotal(amount,included),included,itemized,fullDelivery:delivery[index]};
  });
  const sum=(key:"food"|"menu"|"included"|"itemized"|"fullDelivery")=>lines.reduce((total,line)=>total+Math.round(line[key]*100),0)/100;
  return {lines,foodSubtotal:sum("food"),menuSubtotal:sum("menu"),includedDelivery:sum("included"),itemizedDelivery:sum("itemized"),fullDelivery:sum("fullDelivery")};
}
