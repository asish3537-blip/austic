import { selectedDays, normalizeWindow } from "./lunch-schedule";
import { z } from "zod";
export const workspaceRoleSchema=z.enum(["CUSTOMER","MOTHER","DELIVERY_AGENT"]);
export type WorkspaceRole=z.infer<typeof workspaceRoleSchema>;
export const workspaceRoles:WorkspaceRole[]=["CUSTOMER","MOTHER","DELIVERY_AGENT"];
type WorkspaceIdentity={id:string;identityOwnerId:string|null;role:string;status:string;emailVerifiedAt:Date|null};
export function workspaceRootId(user:Pick<WorkspaceIdentity,"id"|"identityOwnerId">){return user.identityOwnerId??user.id;}
export function sameWorkspaceIdentity(a:{id:string;identityOwnerId?:string|null},b:{id:string;identityOwnerId?:string|null}){return (a.identityOwnerId??a.id)===(b.identityOwnerId??b.id);}
export function availableWorkspace(user:Pick<WorkspaceIdentity,"role"|"status">){return workspaceRoleSchema.safeParse(user.role).success&&["ACTIVE","PENDING"].includes(user.status);}
export function canSwitchWorkspace(source:WorkspaceIdentity,target:WorkspaceIdentity,owner:WorkspaceIdentity){
 return availableWorkspace(source)&&availableWorkspace(target)&&availableWorkspace(owner)&&owner.identityOwnerId===null&&Boolean(owner.emailVerifiedAt)&&workspaceRootId(source)===owner.id&&workspaceRootId(target)===owner.id;
}
const address=z.object({phone:z.string().trim().min(7).max(24),addressLine1:z.string().trim().min(3).max(160),locality:z.string().trim().min(2).max(100),city:z.string().trim().min(2).max(100),pinCode:z.string().trim().regex(/^[0-9A-Za-z -]{4,12}$/)});
export const workspaceApplicationSchema=z.discriminatedUnion("role",[
 address.extend({role:z.literal("CUSTOMER")}).strict(),
 address.extend({role:z.literal("MOTHER"),kitchenName:z.string().trim().min(2).max(120),cuisine:z.string().trim().min(2).max(80),capacityPerDay:z.coerce.number().int().min(1).max(300),availableDays: z.string().trim().max(120).transform(raw=>selectedDays(raw).join(", ")).refine(Boolean,"Select at least one lunch day."),lunchWindow: z.string().trim().max(80).transform(normalizeWindow).refine(Boolean,"Choose valid lunch times with the end after the start.")}).strict(),
 address.extend({role:z.literal("DELIVERY_AGENT"),deliveryName:z.string().trim().min(2).max(100).optional(),vehicleType:z.enum(["Bicycle","Scooter","Motorcycle","Car","Other"])}).strict(),
]);
