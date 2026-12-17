import {OrderRecipient} from "@/components/order-greeting";
import {CustomerWelcome} from "@/components/workspace-welcome";
import { requireAuthenticatedUser } from "@/lib/auth";
import { AccountNavigation } from "@/components/account-navigation";
import { AppBottomNavigation } from "@/components/app-bottom-navigation";

export default async function ProtectedLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const user = await requireAuthenticatedUser();
  if (user.role === "ADMIN") return <>{children}<AppBottomNavigation role="ADMIN" /></>;

  return (
    <OrderRecipient name={user.name}><div className={`customer-app-shell role-app-shell market-workspace role-${user.role.toLowerCase()}`}>
      {user.role==="CUSTOMER"&&<CustomerWelcome/>}
      <AccountNavigation name={user.name} role={user.role} />
      {children}
      <AppBottomNavigation role={user.role} />
    </div></OrderRecipient>
  );
}
