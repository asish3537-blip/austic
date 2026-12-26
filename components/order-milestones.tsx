import type {ReactNode} from "react";
import {UiText,UiDate} from "@/components/ui-language";
import {orderTimeline} from "@/lib/order-timeline";
import type {OrderPhotoStage} from "@/lib/order-photo-policy";
export const stepLabel = {current:"Current stage",recorded:"Update received",passed:"Earlier stage",stopped:"Not reached",upcoming:"Awaiting update"} as const;
type Props={status:string;events?:{status:string;at:string}[];renderPhoto?:(stage:OrderPhotoStage,state:string)=>ReactNode};
export function OrderMilestoneList({status,events=[]}:Props) {
 const current=orderTimeline(status,events).find(step=>step.state==="current");
 const title=status==="CANCELLED"?"Order cancelled":status==="FAILED"?"Delivery could not be completed":status==="DELIVERY_ASSIGNED"?"Courier assigned":current?.label??status.replaceAll("_"," ");
 const latest=[...events].reverse().find(e=>e.status===status&&Number.isFinite(Date.parse(e.at)))?.at??current?.at;
 return <div className="milestone-copy" role="status"><strong aria-current={current?"step":undefined} data-state={current?"current":status==="CANCELLED"||status==="FAILED"?"stopped":undefined}><UiText text={title}/></strong>{latest&&<time style={{display:"block"}} dateTime={latest}><UiDate value={latest}/> <UiText text="IST"/></time>}</div>;
}
export function OrderMilestonesPanel({status,events}:Omit<Props,"renderPhoto">) {
 return <details className="milestones-panel"><summary><span><UiText text="Order progress"/></span></summary><div className="order-progress"><OrderMilestoneList status={status} events={events}/></div></details>;
}
