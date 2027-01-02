import Link from "next/link";
import {UiText,UiDate} from "./ui-language";
import {paymentLabel,orderLabel} from "@/lib/order-view";
import "./order-browse.css";

export function OrderBadge({status,payment=false}:{status:string;payment?:boolean}){
 const tone=payment?(status==="CAPTURED"?"green":status==="FAILED"?"red":"amber"):
   status==="DELIVERED"?"green":status==="CANCELLED"||status==="FAILED"?"red":"neutral";
 return <span className="pk-order-badge" data-tone={tone}>
  {tone==="green"&&<span aria-hidden="true">✓ </span>}<UiText text={payment?paymentLabel(status):orderLabel(status)}/>
 </span>;
}
export function OrderLinks({label,links,compact=false}:{label:string;links:{name:string;href:string;selected:boolean;count?:number}[];compact?:boolean}){
 return <nav className={"pk-order-tabs"+(compact?" pk-order-options":"")} aria-label={label}>
  {links.map(({name,href,selected,count})=><Link key={name} href={href} prefetch={false} aria-current={selected?"page":undefined}>
    <span>{count!=null&&<strong style={{display:"block"}}>{count}</strong>}<UiText text={name}/></span>
  </Link>)}
 </nav>;
}
export function OrderSummary({status,paymentStatus,meal,kitchen,date,endDate,amount,history,plan}:{
 status:string;paymentStatus:string;meal:React.ReactNode;kitchen:string;date:string;endDate?:string;amount:string;history:boolean;plan:boolean
}){
 return <summary>
  <span className="pk-order-line"><OrderBadge status={history?status:paymentStatus} payment={!history}/>
   <span className="pk-order-when"><UiDate value={date} dateOnly={Boolean(endDate)}/>{endDate&&<> – <UiDate value={endDate} dateOnly/></>} IST</span></span>
  <strong className="pk-order-name">{meal}</strong>
  <span className="pk-order-line"><span>{kitchen}{plan&&<> · <UiText text="Meal plan"/></>}</span><b>{amount}</b></span>
  <span className="pk-order-line pk-order-open"><span><UiText text={history?"Details":orderLabel(status)}/></span><span aria-hidden="true">⌄</span></span>
 </summary>;
}
