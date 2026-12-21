import type {ReactNode} from "react";
import {UiText,UiDate} from "@/components/ui-language";
import {orderTimeline} from "@/lib/order-timeline";
import type {OrderPhotoStage} from "@/lib/order-photo-policy";
export const stepLabel = {current:"Current stage",recorded:"Update received",passed:"Earlier stage",stopped:"Not reached",upcoming:"Awaiting update"} as const;
type Props={status:string;events?:{status:string;at:string}[];renderPhoto?:(stage:OrderPhotoStage,state:string)=>ReactNode};
export function OrderMilestoneList({status,events=[],renderPhoto}:Props) {
 const stages=orderTimeline(status,events);
 return <><ol className="paustik-milestones">{stages.map(step=><li key={step.status} data-state={step.state} aria-current={step.state==="current"?"step":undefined}><div className="milestone-copy"><strong><UiText text={step.label}/></strong><small><UiText text={stepLabel[step.state as keyof typeof stepLabel]}/></small></div>{step.at&&<time dateTime={step.at}><UiDate value={step.at}/> <UiText text="IST"/></time>}{step.photo&&renderPhoto?.(step.photo,step.state)}</li>)}</ol>{["CANCELLED","FAILED"].includes(status)&&<p className="milestone-stop" role="status"><UiText text={status==="CANCELLED"?"Order cancelled":"Delivery could not be completed"}/></p>}</>;
}
export function OrderMilestonesPanel({status,events}:Omit<Props,"renderPhoto">) {
 const step=orderTimeline(status,events??[]).find(m=>m.state==="current");
 return <details className="milestones-panel"><summary><span><UiText text="Order progress"/>{step&&<small> · <UiText text={step.label}/></small>}</span></summary><div className="order-progress"><OrderMilestoneList status={status} events={events}/></div></details>;
}
