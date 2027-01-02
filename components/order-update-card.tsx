import "./operations.css";
import Link from "next/link";
import type {ReactNode} from "react";
import {UiText,UiDate} from "@/components/ui-language";

type UpdateOrder={
  orderNumber:string;
  status:string;
  paymentStatus:string;
  scheduledFor:string;
  kitchenName:string;
  total:string;
  items:{mealName:string;quantity:number}[];
};

function statusTone(status:string){
  if(["DELIVERED","CAPTURED"].includes(status))return "success";
  if(["CANCELLED","FAILED","REFUNDED","PARTIALLY_REFUNDED"].includes(status))return "neutral";
  return "pending";
}
function statusText(status:string){
  return status.toLowerCase().replaceAll("_"," ");
}

export function OrderUpdateCard({order,href,paymentAction,tracking,deliveryDetails,planSummary,feedback,customer=false}:{order:UpdateOrder;href:string;paymentAction?:ReactNode;tracking?:ReactNode;deliveryDetails?:ReactNode;planSummary?:ReactNode;feedback?:ReactNode;customer?:boolean}){
  return <main className="order-update-shell">
    <section className="order-update-card" aria-labelledby="order-update-title">
      {customer&&<Link className="pk-order-back" href={href} replace><span aria-hidden="true">&larr;</span><UiText text="Back"/></Link>}
      <header className="order-update-header">
        <div className="order-update-heading">
          <p className="order-update-eyebrow"><UiText text="Order update"/></p>
          <h1 id="order-update-title">{order.items.map(item=>(item.quantity>1?item.quantity+" × ":"")+item.mealName).join(", ")||order.orderNumber}</h1>
          <small>{order.orderNumber}</small>
        </div>
        <span className="order-update-status" data-tone={statusTone(order.status)}>
          <span className="order-update-status-dot" aria-hidden="true"/>
          <UiText text={statusText(order.status)}/>
        </span>
      </header>
      {tracking&&<section className="order-update-tracking">{tracking}</section>}
      {deliveryDetails}
      <section className="pk-order-receipt">
      <dl className="order-update-details">
        <div>
          <dt><UiText text="Your kitchen"/></dt>
          <dd>{order.kitchenName}</dd>
        </div>
        <div>
          <dt><UiText text="Scheduled delivery"/></dt>
          <dd><time dateTime={order.scheduledFor}><UiDate value={order.scheduledFor}/> <UiText text="IST"/></time></dd>
        </div>
      </dl>
      <div className="order-update-summary">
        <div className="order-update-items">
          <h2><UiText text="Order items"/></h2>
          <ul>{order.items.map((item,i)=><li key={i}>
            <span className="order-update-quantity">{item.quantity} ×</span>
            <span>{item.mealName}</span>
          </li>)}</ul>
        </div>
        <dl className="order-update-payment">
          <div><dt><UiText text="Total"/></dt><dd className="order-update-total">{order.total}</dd></div>
          <div><dt><UiText text="Payment status"/></dt><dd><span className="order-update-payment-status" data-tone={statusTone(order.paymentStatus)}>
            <span className="order-update-status-dot" aria-hidden="true"/><UiText text={statusText(order.paymentStatus)}/>
          </span></dd></div>
        </dl>
      </div>
      </section>
      {planSummary}
      {feedback}
      {paymentAction&&<div className="order-update-payment-action">{paymentAction}</div>}
      <div className="order-update-actions">
        <Link className="order-update-view" href={href}><UiText text="View order"/> <span aria-hidden="true">→</span></Link>
      </div>
      {customer&&<footer className="order-update-brand"><strong><UiText text="India’s neighborhood kitchen app"/></strong><small>Paustik</small></footer>}
    </section>
  </main>;
}
