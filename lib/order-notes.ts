import {z} from "zod";

export const handoverOptions = ["Leave at door", "Quiet delivery", "Meet in lobby", "Meet downstairs"] as const;
export const orderNoteInput = z.discriminatedUnion("channel", [
  z.object({channel:z.literal("cooking"), text:z.string().trim().max(240)}),
  z.object({channel:z.literal("delivery"), text:z.string().trim().max(240), handover:z.union([z.enum(handoverOptions),z.literal("")])}),
  z.object({channel:z.literal("kitchen"), text:z.string().trim().max(240)}),
  z.object({channel:z.literal("contact"), allowCall:z.boolean()}),
  z.object({channel:z.literal("customer"), cooking:z.string().trim().max(240).optional(), delivery:z.string().trim().max(240).optional(), handover:z.union([z.enum(handoverOptions),z.literal("")]).optional()}),
]);
const schema = z.object({ version:z.literal(1), legacy:z.string().optional(), cooking:z.string().optional(), delivery:z.string().optional(), handover:z.enum(handoverOptions).optional(), kitchen:z.string().optional(), customerNotesSent:z.number().int().min(0).max(2).optional(), allowCall:z.boolean().optional() });
export type OrderNotes = z.infer<typeof schema>;

export function readOrderNotes(raw: string | null): OrderNotes {
  if (!raw) return {version:1};
  try {
    const parsed = schema.safeParse(JSON.parse(raw));
    if (parsed.success) return parsed.data;
  } catch { /* Older orders may contain an unstructured note. */ }
  return {version:1, legacy:raw};
}

export function visibleOrderNotes(notes: OrderNotes, role: string) {
  if (role === "DELIVERY_AGENT") return {delivery:notes.delivery, handover:notes.handover};
  if (role === "MOTHER") return {cooking:notes.cooking, kitchen:notes.kitchen};
  return {cooking:notes.cooking, delivery:notes.delivery, handover:notes.handover, kitchen:notes.kitchen, allowCall:notes.allowCall, customerNotesSent:notes.customerNotesSent};
}

export function canWriteOrderNote(role: string, status: string, channel: z.infer<typeof orderNoteInput>["channel"]) {
  if (channel === "kitchen") return role === "MOTHER" && ["CONFIRMED", "ASSIGNED_TO_MOTHER", "PREPARING", "READY_FOR_PICKUP", "DELIVERY_ASSIGNED"].includes(status);
  if (role !== "CUSTOMER") return false;
  if (channel === "cooking") return ["ORDER_PLACED", "CONFIRMED", "ASSIGNED_TO_MOTHER"].includes(status);
  return ["ORDER_PLACED", "CONFIRMED", "ASSIGNED_TO_MOTHER", "PREPARING", "READY_FOR_PICKUP", "DELIVERY_ASSIGNED", "PICKED_UP", "OUT_FOR_DELIVERY"].includes(status);
}

type NoteInput = z.infer<typeof orderNoteInput>;
type NoteUpdate = {ok:true;notes:OrderNotes;changed:boolean}|{ok:false;status:400|404|409;error:string};

/** One customer save can update cooking, delivery and handover atomically.
 * Retain the legacy channel API, role/stage boundaries and existing send limit.
 * A no-op never consumes a save. Phone sharing is always a separate opt-in. */
export function applyOrderNote(current:OrderNotes,role:string,status:string,input:NoteInput):NoteUpdate {
  const missing={ok:false,status:404,error:"Order notes are unavailable."} as const;
  if(input.channel==="customer"){
    if(role!=="CUSTOMER"||!canWriteOrderNote(role,status,"customer"))return missing;
    if(input.cooking!==undefined&&!canWriteOrderNote(role,status,"cooking"))return missing;
    if((input.delivery!==undefined||input.handover!==undefined)&&!canWriteOrderNote(role,status,"delivery"))return missing;
    if(input.cooking===undefined&&input.delivery===undefined&&input.handover===undefined)return {ok:false,status:400,error:"Choose an order note to save."};
  }else if(!canWriteOrderNote(role,status,input.channel))return missing;

  const notes={...current};
  if(input.channel==="customer"){
    if(input.cooking!==undefined)notes.cooking=input.cooking||undefined;
    if(input.delivery!==undefined)notes.delivery=input.delivery||undefined;
    if(input.handover!==undefined)notes.handover=input.handover||undefined;
  }else if(input.channel==="contact"){
    notes.allowCall=input.allowCall;
  }else{
    notes[input.channel]=input.text||undefined;
    if(input.channel==="delivery")notes.handover=input.handover||undefined;
  }
  const changed=["cooking","delivery","handover","kitchen","allowCall"].some(key=>{
    const field=key as "cooking"|"delivery"|"handover"|"kitchen"|"allowCall";
    return (notes[field]??"")===(current[field]??"")?false:true;
  });
  if(!changed)return {ok:true,notes:current,changed:false};
  if(input.channel!=="contact"&&input.channel!=="kitchen"){
    const sent=current.customerNotesSent??0;
    if(sent>=2)return {ok:false,status:409,error:"You can send up to two notes for this delivery."};
    notes.customerNotesSent=sent+1;
  }
  return {ok:true,notes,changed:true};
}
