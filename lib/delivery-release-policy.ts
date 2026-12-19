import {z} from "zod";

export const deliveryReleaseReasons = [
  ["VEHICLE_BREAKDOWN","Vehicle breakdown","वाहन खराब हो गया","ଗାଡ଼ି ଖରାପ ହୋଇଗଲା"],
  ["EMERGENCY","Emergency","आपात स्थिति","ଜରୁରୀ ପରିସ୍ଥିତି"],
  ["DISTANCE","Distance or route problem","दूरी या रास्ते की समस्या","ଦୂରତା ବା ରାସ୍ତା ସମସ୍ୟା"],
  ["INCORRECT_ADDRESS","Incorrect address","गलत पता","ଭୁଲ୍ ଠିକଣା"],
  ["KITCHEN_DELAY","Kitchen delay","किचन में देरी","ରୋଷେଇଘରରେ ବିଳମ୍ବ"],
  ["CUSTOMER_UNAVAILABLE","Customer unavailable","ग्राहक उपलब्ध नहीं","ଗ୍ରାହକ ଉପଲବ୍ଧ ନାହାନ୍ତି"],
  ["ACCEPTED_BY_MISTAKE","Accepted by mistake","गलती से स्वीकार किया","ଭୁଲ୍‌ରେ ଗ୍ରହଣ କରିଛି"],
  ["OTHER","Other reason","अन्य कारण","ଅନ୍ୟ କାରଣ"],
] as const;
export const releaseReasonCodes=deliveryReleaseReasons.map(row=>row[0]);
export const deliveryReleaseInput=z.object({reason:z.enum(releaseReasonCodes),note:z.string().trim().max(240).default("")})
  .refine(value=>value.reason!=="OTHER"||value.note.length>=10,{path:["note"],message:"Describe the other reason in at least 10 characters."});
export type DeliveryReleaseInput=z.infer<typeof deliveryReleaseInput>;
export const releaseAuditPrefix="RIDER_RELEASE:";
export const handoverHelpPrefix="RIDER_HANDOVER_HELP:";
export function releaseMode(delivery:{status:string;pickupAt:Date|null},orderStatus:string){
  if(["DELIVERED","CANCELLED","FAILED"].includes(orderStatus)||["DELIVERED","CANCELLED","FAILED"].includes(delivery.status))return "UNAVAILABLE";
  if(delivery.pickupAt||["PICKED_UP","OUT_FOR_DELIVERY"].includes(delivery.status))return "SUPPORT";
  return ["ASSIGNED","ACCEPTED","GOING_TO_PICKUP"].includes(delivery.status)?"RELEASE":"UNAVAILABLE";
}
export function releaseReasonLabel(reason:string,language="en"){
  const row=deliveryReleaseReasons.find(row=>row[0]===reason);
  return row?.[language==="hi"?2:language==="or"?3:1]??reason;
}
export function readReleaseAudit(detail:string|null){
  const prefix=detail?.startsWith(releaseAuditPrefix)?releaseAuditPrefix:detail?.startsWith(handoverHelpPrefix)?handoverHelpPrefix:null;
  if(!prefix||!detail)return null;
  try{const start=detail.indexOf("{");if(start<0)return null;const raw=JSON.parse(detail.slice(start));const input=deliveryReleaseInput.safeParse(raw);if(!input.success||typeof raw.deliveryId!=="string"||typeof raw.agentId!=="string")return null;return {...input.data,deliveryId:raw.deliveryId,agentId:raw.agentId,supportRequired:prefix===handoverHelpPrefix};}catch{return null;}
}
