import {UiText} from "@/components/ui-language";
export type PhotoStatus="verified"|"unverified"|"required"|"pending"|"unavailable";
const labels:Record<PhotoStatus,string>={verified:"Verified",unverified:"Unverified photo",required:"Photo required",pending:"Awaiting photo",unavailable:"Photo unavailable"};
export function PhotoStatusBadge({status,qualifier=false}:{status:PhotoStatus;qualifier?:boolean}) {
  return <span className={"photo-status-badge"+(status==="verified"?" photo-verified":"")} data-photo-status={status} aria-label={status==="verified"?"Verified photo — photo match only":undefined} title={status==="verified"?"AI visual match only; not food safety certification or proof of delivery.":undefined}><span aria-hidden="true">{status==="verified"?"✓":status==="required"?"!":"•"}</span><UiText text={labels[status]}/>{qualifier&&status==="verified"&&<small><UiText text="Photo match only"/></small>}</span>;
}
