import Link from "next/link";
import {orderUpdatePath} from "@/lib/notification-target";
import {AppIcon} from "@/components/app-icon";
import {CustomerOrderTime} from "@/components/customer-order-time";
import {OrderCalls} from "@/components/order-calls";
import {UiText} from "@/components/ui-language";

const statusLabels: Record<string, string> = {
  ORDER_PLACED: "Order placed",
  CONFIRMED: "Confirmed",
  ASSIGNED_TO_MOTHER: "Assigned to kitchen",
  PREPARING: "Preparing",
  READY_FOR_PICKUP: "Ready for pickup",
  DELIVERY_ASSIGNED: "Delivery assigned",
  PICKED_UP: "Picked up",
  OUT_FOR_DELIVERY: "Out for delivery",
};
const readyStatuses = new Set(["READY_FOR_PICKUP", "DELIVERY_ASSIGNED", "PICKED_UP", "OUT_FOR_DELIVERY"]);

type ActiveOrderProps = {
  id: string;
  status: string;
  kitchenName: string;
  scheduledFor: string;
  items: {mealName: string; quantity: number}[];
  productOrder: boolean;
  paymentDue: boolean;
};

export function CustomerActiveOrder({id, status, kitchenName, scheduledFor, items, productOrder, paymentDue}: ActiveOrderProps) {
  return (
    <li className="customer-active-order" data-stage={readyStatuses.has(status) ? "ready" : "scheduled"}>
      <div className="customer-active-order-main">
        <div className="customer-active-order-heading">
          <div className="customer-active-order-kitchen">
            <strong>{items.map(item => item.quantity + " × " + item.mealName).join(", ") || kitchenName}</strong>
            <small>{kitchenName}</small>
          </div>
          <span className="customer-active-order-badge"><UiText text={statusLabels[status] ?? "Status"}/>{paymentDue && <> · <UiText text="Payment pending"/></>}</span>
        </div>
        <div className="customer-active-order-actions">
          <div className="customer-active-order-schedule">
            <AppIcon name="calendar"/>
            <CustomerOrderTime scheduledFor={scheduledFor}/>
          </div>
          <Link className="customer-active-order-track" href={paymentDue?(productOrder?"/customer/purchases#order-":"/customer/orders#order-")+id:orderUpdatePath(id)}>
            <UiText text={paymentDue ? "Pay & track" : "Track order"}/> <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>
      {!paymentDue&&<div className="customer-active-order-notes">
        <OrderCalls key={id+status} orderId={id} status={status}/>
      </div>}
    </li>
  );
}
