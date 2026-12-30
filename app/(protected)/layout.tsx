import "./role-navigation.css";
import "./order-density.css";
import {serviceDay} from "@/lib/meal-dispatch-day";
import {fulfilmentFilter} from "@/lib/cod";
import { OrderRecipient } from "@/components/order-greeting";
import { CustomerWelcome } from "@/components/workspace-welcome";
import { requireAuthenticatedUser } from "@/lib/auth";
import { AccountNavigation } from "@/components/account-navigation";
import { AppBottomNavigation } from "@/components/app-bottom-navigation";
import { KitchenIncomingAlert } from "@/components/mother-order-dock";
import { prisma } from "@/lib/prisma";
import { isLocalAuthMode } from "@/lib/local-auth-mode";

export default async function ProtectedLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const user = await requireAuthenticatedUser();
  if (user.role==="ADMIN") return <>{children}<AppBottomNavigation role="ADMIN"/></>;
  const incoming=user.role==="MOTHER"&&!isLocalAuthMode()?await prisma.order.findFirst({
    where:{mother:{userId:user.id},status:"ORDER_PLACED",scheduledFor:serviceDay(),...fulfilmentFilter},orderBy:{orderedAt:"desc"},select:{id:true},
  }).catch(()=>null):null;
  return <OrderRecipient name={user.name}>
    <div className={`customer-app-shell role-app-shell market-workspace role-${user.role.toLowerCase()}`}>
      {user.role==="CUSTOMER"&&<CustomerWelcome/>}
      <AccountNavigation name={user.name} role={user.role}/>
      {children}
      {user.role==="MOTHER"&&<KitchenIncomingAlert orderId={incoming?.id}/>}
      <AppBottomNavigation role={user.role}/>
    </div>
  </OrderRecipient>;
}
