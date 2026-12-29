import {z} from "zod";
import type {PlanMenu} from "./customer-plan-selection";
import {weeklyPlanSelectionState} from "./customer-plan-selection";

const serviceDate=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(d=>{const n=new Date(d+"T00:00:00Z");return Number.isFinite(n.getTime())&&n.toISOString().slice(0,10)===d;});
export const planPeriodSchema=z.enum(["BREAKFAST","LUNCH","DINNER"]);
export type PlanPeriod=z.infer<typeof planPeriodSchema>;
const mealSnapshot=z.object({menuId:z.string().uuid(),serviceDate,name:z.string().min(1).max(160),price:z.number().finite().min(0).max(100000),deliveryTime:z.string().max(30).optional()});
export const planDraftSchema=z.object({
 kitchenId:z.string().uuid(),kitchenName:z.string().min(1).max(160),period:planPeriodSchema,renewalId:z.string().uuid().optional(),
 dates:z.array(serviceDate).min(1).max(7),menuIds:z.array(z.string().uuid()).max(7),
 meals:z.array(mealSnapshot).max(7),quantity:z.number().int().min(1).max(5),step:z.union([z.literal(0),z.literal(1),z.literal(2)]),
 activeDate:serviceDate.optional(),updatedAt:z.number().finite().nonnegative()
}).refine(d=>new Set(d.dates).size===d.dates.length&&new Set(d.menuIds).size===d.menuIds.length&&
 new Set(d.meals.map(m=>m.serviceDate)).size===d.meals.length&&d.meals.every(m=>d.dates.includes(m.serviceDate)&&d.menuIds.includes(m.menuId))&&d.menuIds.every(id=>d.meals.some(m=>m.menuId===id)));
export type PlanDraft=z.infer<typeof planDraftSchema>;
export type PlanSelection=Pick<PlanDraft,"period"|"dates"|"menuIds"|"quantity"|"step"|"activeDate">;
export function planDraftKey(d:Pick<PlanDraft,"kitchenId"|"period"|"renewalId">){return [d.kitchenId,d.period,d.renewalId??"new"].join("|");}
export function parsePlanDrafts(raw:unknown):PlanDraft[]{
 if(!Array.isArray(raw))return [];
 const map=new Map<string,PlanDraft>();
 for(const entry of raw.slice(0,60)){const p=planDraftSchema.safeParse(entry);if(p.success){const key=planDraftKey(p.data),last=map.get(key);if(!last||last.updatedAt<=p.data.updatedAt)map.set(key,p.data);}}
 return [...map.values()].sort((a,b)=>b.updatedAt-a.updatedAt).slice(0,30);
}
export function planDraftHref(d:PlanDraft){const params=new URLSearchParams({mode:"subscription",draftPeriod:d.period});if(d.renewalId)params.set("renew",d.renewalId);return "/customer/kitchens/"+encodeURIComponent(d.kitchenId)+"?"+params.toString()+"#kitchen-subscription";}
export function resumePlanDraft(d:PlanDraft,menus:PlanMenu[]):PlanSelection{
 const current=menus.filter(m=>(m.mealPeriod??"LUNCH")===d.period);
 const {readyDates,readyReview,remaining,days}=weeklyPlanSelectionState(current,d.dates,d.menuIds,d.quantity);
 const step=!readyDates?0:d.step===2&&!readyReview?1:d.step;
 const activeDate=days.some(([day])=>day===d.activeDate)?d.activeDate:remaining[0]??days[0]?.[0];
 return {period:d.period,dates:d.dates,menuIds:d.menuIds,quantity:d.quantity,step,activeDate};
}
export function buildPlanDraft(kitchenId:string,kitchenName:string,renewalId:string|undefined,selection:PlanSelection,menus:PlanMenu[],old?:PlanDraft):PlanDraft|null{
 if(!selection.dates.length)return null;
 const snapshots=selection.menuIds.flatMap(id=>{
  const live=menus.find(m=>m.menuId===id&&(m.mealPeriod??"LUNCH")===selection.period);
  const m=live??old?.meals.find(x=>x.menuId===id);
  return m&&selection.dates.includes(m.serviceDate)?[{menuId:m.menuId,serviceDate:m.serviceDate,name:m.name,price:m.price,deliveryTime:m.deliveryTime}]:[];
 });
 const result=planDraftSchema.safeParse({kitchenId,kitchenName,renewalId,...selection,menuIds:snapshots.map(m=>m.menuId),meals:snapshots,updatedAt:Date.now()});
 return result.success?result.data:null;
}
