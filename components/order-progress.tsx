"use client";
import {UiText} from "./ui-language";
import {OrderMilestoneList} from "./order-milestones";
import {OrderPhotos} from "./order-photos";
type ProgressProps={orderId:string;status:string;events:{status:string;at:string}[];pilot?:boolean;paymentStatus?:string};

export function OrderProgressPanel({initiallyOpen=false,...props}:ProgressProps&{initiallyOpen?:boolean}){
 return <>
   <details className="milestones-panel" open={initiallyOpen}><summary><UiText text="Order progress"/></summary><OrderProgress {...props}/></details>
   <OrderPhotos orderId={props.orderId} pilot={props.pilot}/>
 </>;
}
export function OrderProgress({status,events,paymentStatus}:ProgressProps){
 const payment=["CANCELLED","FAILED"].includes(status)&&["CAPTURED","PENDING"].includes(paymentStatus??"")?null:paymentStatus==="CAPTURED"?"Payment confirmed":paymentStatus==="PENDING"?"Payment pending":paymentStatus==="FAILED"?"Payment failed":paymentStatus==="REFUNDED"?"Refunded":paymentStatus==="PARTIALLY_REFUNDED"?"Partially refunded":paymentStatus?.replaceAll("_"," ");
 return <section className="order-progress"><OrderMilestoneList status={status} events={events}/>{payment&&<small><UiText text={payment}/></small>}</section>;
}
