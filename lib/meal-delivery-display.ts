// Presentation only. All authoritative food, fare, wallet and settlement values stay unchanged.
// Split once per scheduled delivery (not per serving), with any odd paisa remaining itemized.
export function splitDeliveryDisplay(deliveryFee:number){
  const paise=Math.round(deliveryFee*100);
  if(!Number.isSafeInteger(paise)||paise<0)throw Error("Invalid delivery fee");
  const included=Math.floor(paise/2);
  return {included:included/100,itemized:(paise-included)/100};
}
// Round half-up to the nearest rupee only when delivery can absorb the difference.
// Never invent a delivery charge, create a negative fee or change the actual payable total.
export function mealDisplaySubtotal(food:number,deliveryContribution:number|undefined,quantity=1,deliveryFee?:number){
  const foodPaise=Math.round(food*100)*quantity;
  const included=Math.round((deliveryContribution??0)*100);
  const fare=Math.round((deliveryFee??(included*2/100))*100);
  const exact=foodPaise+included;
  const rounded=Math.floor((exact+50)/100)*100;
  return (fare>0&&rounded>=foodPaise&&rounded<=foodPaise+fare?rounded:exact)/100;
}
export function mealDeliveryDisplay(food:number[],delivery:number[]){
  if(food.length!==delivery.length)throw Error("Invalid delivery breakdown");
  const lines=food.map((amount,index)=>{
    const {included}=splitDeliveryDisplay(delivery[index]);
    const menu=mealDisplaySubtotal(amount,included,1,delivery[index]);
    const displayedIncluded=Math.round(menu*100)-Math.round(amount*100);
    return {food:amount,menu,included:displayedIncluded/100,itemized:(Math.round(delivery[index]*100)-displayedIncluded)/100,fullDelivery:delivery[index]};
  });
  const sum=(key:"food"|"menu"|"included"|"itemized"|"fullDelivery")=>lines.reduce((total,line)=>total+Math.round(line[key]*100),0)/100;
  return {lines,foodSubtotal:sum("food"),menuSubtotal:sum("menu"),includedDelivery:sum("included"),itemizedDelivery:sum("itemized"),fullDelivery:sum("fullDelivery")};
}
