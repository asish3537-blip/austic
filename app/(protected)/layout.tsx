import {OrderRecipient} from "@/components/order-greeting";
import {CustomerWelcome} from "@/components/workspace-welcome";
import { requireAuthenticatedUser } from "@/lib/auth";
import { AccountNavigation } from "@/components/account-navigation";
import { AppBottomNavigation } from "@/components/app-bottom-navigation";
import { CustomerOrderDock } from "@/components/customer-order-dock";
import { MotherOrderDock } from "@/components/mother-order-dock";
import { prisma } from "@/lib/prisma";
import { isLocalAuthMode } from "@/lib/local-auth-mode";
import { isCashOrder } from "@/lib/cod";

export default async function ProtectedLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const user = await requireAuthenticatedUser();
  if (user.role === "ADMIN") return <>{children}<AppBottomNavigation role="ADMIN" /></>;

  let activeOrders: { id:string; orderNumber:string; status:string; scheduledFor:string; paymentStatus:string; cashDue:boolean; kitchen:{name:string}; items:{mealName:string;quantity:number}[]; productRequest:{id:string}|null; delivery:{status:string}|null }[] = [];
  let incomingKitchenOrders: { id:string; orderNumber:string; customer:string; items:string[]; scheduledFor:string; status:string }[] = [];
  if (!isLocalAuthMode() && user.role === "CUSTOMER") {
    try {
      const rows = await prisma.order.findMany({
        where:{ customerId:user.id, status:{notIn:["DELIVERED","CANCELLED","FAILED"]} },
        orderBy:{orderedAt:"desc"}, take:10,
        select:{ id:true, orderNumber:true, status:true, scheduledFor:true, paymentStatus:true, policySnapshot:true, productRequest:{select:{id:true}}, delivery:{select:{status:true}}, kitchen:{select:{name:true}}, items:{select:{mealName:true,quantity:true}} },
      });
      activeOrders = rows.map(({policySnapshot,...row})=>({...row,cashDue:isCashOrder(policySnapshot),scheduledFor:row.scheduledFor.toISOString()}));
    } catch (error) { console.error("Paustik active-order strip could not load.", error instanceof Error ? error.name : "unknown error"); }
  }
  if (!isLocalAuthMode() && user.role === "MOTHER") {
    try {
      const rows = await prisma.order.findMany({
        where:{mother:{userId:user.id},status:{in:["ORDER_PLACED","CONFIRMED","PREPARING","READY_FOR_PICKUP"]}}, orderBy:{orderedAt:"desc"}, take:10,
        select:{id:true,orderNumber:true,status:true,scheduledFor:true,customer:{select:{name:true}},items:{select:{mealName:true,quantity:true}}},
      });
      incomingKitchenOrders = rows.map(row=>({id:row.id,orderNumber:row.orderNumber,status:row.status,scheduledFor:row.scheduledFor.toISOString(),customer:row.customer.name,items:row.items.map(item=>`${item.quantity} × ${item.mealName}`)}));
    } catch (error) { console.error("Paustik incoming kitchen alert could not load.", error instanceof Error ? error.name : "unknown error"); }
  }

  return (
    <OrderRecipient name={user.name}><div className={`customer-app-shell role-app-shell market-workspace role-${user.role.toLowerCase()}`}>
      {user.role==="CUSTOMER"&&<CustomerWelcome/>}
      <AccountNavigation name={user.name} role={user.role} />
      {children}
      {user.role === "CUSTOMER" && <CustomerOrderDock initialOrders={activeOrders} />}
      {user.role === "MOTHER" && <MotherOrderDock initialOrders={incomingKitchenOrders} />}
      {((user.role !== "CUSTOMER" && user.role !== "MOTHER") || (user.role === "CUSTOMER" && activeOrders.length === 0) || (user.role === "MOTHER" && incomingKitchenOrders.length === 0)) && <AppBottomNavigation role={user.role} />}
    </div></OrderRecipient>
  );
}
