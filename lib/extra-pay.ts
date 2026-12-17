import {z} from "zod";
export const rateId="ROUTE_MIN19_EXTRA10";
export const requestSchema=z.object({deliveryId:z.uuid(),extra:z.number().int().positive().safe(),reason:z.string().trim().min(3).max(160)});
export const decisionSchema=z.object({deliveryId:z.uuid(),requestId:z.uuid(),approve:z.boolean()});
export const ruleSchema=z.object({method:z.literal(rateId),courierCap:z.number().positive(),supplement:z.object({
 id:z.uuid(),extra:z.number().int().positive(),reason:z.string(),state:z.enum(["PENDING","APPROVED","DECLINED"]),requestedBy:z.uuid(),requestedAt:z.string()
}).optional()});
export function extraAllowed(base:number,extra:number,cap:number){
 return Number.isSafeInteger(extra)&&extra>0&&base>0&&base+extra<=cap;
}
