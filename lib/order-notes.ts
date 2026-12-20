import {z} from "zod";

export const handoverOptions = ["Leave at door", "Quiet delivery", "Meet in lobby", "Meet downstairs"] as const;
export const orderNoteInput = z.discriminatedUnion("channel", [
  z.object({channel:z.literal("cooking"), text:z.string().trim().max(240)}),
  z.object({channel:z.literal("delivery"), text:z.string().trim().max(240), handover:z.union([z.enum(handoverOptions),z.literal("")])}),
  z.object({channel:z.literal("kitchen"), text:z.string().trim().max(240)}),
  z.object({channel:z.literal("contact"), allowCall:z.boolean()}),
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
