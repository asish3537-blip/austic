import { z } from "zod";
import {mealDisplaySubtotal} from "./meal-delivery-display";
import {MEAL_PLAN_DAILY_DELIVERY_CAP_PAISE} from "./delivery-value-discount";

const base=z.object({
  id:z.string().uuid(), name:z.string().min(1).max(160), kitchen:z.string().max(160),
  price:z.number().finite().min(0).max(100000), quantity:z.number().int().min(1).max(100),
  min:z.number().int().min(1).max(100), max:z.number().int().min(1).max(100),
});
export const cartLineSchema=z.discriminatedUnion("kind",[
  base.extend({kind:z.literal("meal"),deliveryEstimate:z.number().finite().min(0).max(200).optional().catch(undefined),deliveryContribution:z.number().finite().min(0).max(100).optional().catch(undefined),tier:z.string().max(40),mealPeriod:z.string().regex(/^(BREAKFAST|LUNCH|DINNER)$/).optional().catch(undefined),serviceDate:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(d=>{const date=new Date(d+"T00:00:00Z");return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===d;}),deliveryTime:z.string().max(30),kitchenId:z.string().uuid()}),
  base.extend({kind:z.literal("product"),kitchenId:z.string().uuid().optional(),unit:z.string().max(50),addressId:z.string().uuid().optional(),scheduledFor:z.string().datetime().optional(),requestId:z.string().uuid().optional(),requestVersion:z.number().int().min(0).optional(),hasImage:z.boolean().optional(),photoVerified:z.boolean().optional(),updatedAt:z.string().max(60).optional()}),
]);
export type CartLine=z.infer<typeof cartLineSchema>;
export function lineKey(line:Pick<CartLine,"id"|"kind">){return line.kind+":"+line.id;}
export function parseCart(value:unknown):CartLine[]{
  if(!Array.isArray(value))return [];
  const unique=new Map<string,CartLine>();
  for(const raw of value.slice(0,50)){
    const parsed=cartLineSchema.safeParse(raw);if(!parsed.success)continue;
    const row=parsed.data;if(row.min>row.max||row.quantity<row.min||row.quantity>row.max||(row.kind==="meal"&&(row.min!==1||row.max>8)))continue;
    unique.set(lineKey(row),row);
  }
  return [...unique.values()];
}
export function cartAdd(lines:CartLine[],line:CartLine){
  const validated=parseCart([line])[0];if(!validated)return lines;
  const key=lineKey(validated),existing=lines.find(x=>lineKey(x)===key);
  if(existing){if(existing.kind==="product"&&existing.requestId)return lines;if(existing.quantity===validated.quantity&&existing.price===validated.price&&existing.kind==="product"&&validated.kind==="product"&&existing.addressId===validated.addressId&&existing.scheduledFor===validated.scheduledFor)return lines;return lines.map(x=>lineKey(x)===key?validated:x);}
  return lines.length>=50?lines:[...lines,validated];
}
export function cartQuantity(lines:CartLine[],key:string,quantity:number){
  return lines.map(line=>{
    if(lineKey(line)!==key||!Number.isInteger(quantity)||quantity<line.min||quantity>line.max||(line.kind==="meal"&&quantity>5&&quantity>=line.quantity)||line.quantity===quantity)return line;
    return line.kind==="product"?{...line,quantity,requestId:undefined,requestVersion:undefined}:{...line,quantity};
  });
}
export function cartSubtotal(lines:CartLine[]){return Math.round(lines.reduce((sum,line)=>sum+line.price*line.quantity,0)*100)/100;}

export const cartMoney=(n:number)=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",minimumFractionDigits:Number.isInteger(n)?0:2,maximumFractionDigits:2}).format(n);

export function cartDisplayLine(line:CartLine){return mealDisplaySubtotal(line.price,line.kind==="meal"?line.deliveryContribution:undefined,line.quantity,line.kind==="meal"?line.deliveryEstimate:undefined);}
export function cartDisplaySubtotal(lines:CartLine[]){return lines.reduce((total,line)=>total+Math.round(cartDisplayLine(line)*100),0)/100;}

// Never infer kitchen identity from its display name, or merge different delivery slots.
export function cartGroupKey(line:CartLine){
 if(line.kind==="meal")return ["meal",line.kitchenId,line.serviceDate,line.deliveryTime].join("|");
 if(!line.kitchenId||line.requestId)return lineKey(line);
 return ["product",line.kitchenId,line.addressId??"",line.scheduledFor??"next"].join("|");
}
export function cartGroups(lines:CartLine[]){
 const groups=new Map<string,CartLine[]>();
 for(const line of lines){const key=cartGroupKey(line);groups.set(key,[...(groups.get(key)??[]),line]);}
 return [...groups.values()];
}

// Estimate only; the server binds each selected address and slot to the final quote.
export function cartGroupDeliveryEstimate(lines:CartLine[]):number|null {
  if(!lines.length||!lines.every(line=>line.kind==="meal"&&line.deliveryEstimate!==undefined))return null;
  const fee=Math.max(...lines.map(line=>line.kind==="meal"?line.deliveryEstimate??0:0));
  return lines.length>1?Math.min(MEAL_PLAN_DAILY_DELIVERY_CAP_PAISE/100,fee+10):fee;
}
