import { AsapDeliveryNote } from "@/components/asap-delivery-brand";
import { requireAuthenticatedUser } from "@/lib/auth";
import { AccountNavigation } from "@/components/account-navigation";
import { AppBottomNavigation } from "@/components/app-bottom-navigation";
import { HeroFoodVideo } from "@/components/hero-food-video";
import "./workspace-video.css";

export default async function ProtectedLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const user = await requireAuthenticatedUser();
  if (user.role === "ADMIN") return <>{children}<AppBottomNavigation role="ADMIN" /></>;
  const asapRole = user.role === "CUSTOMER" ? "customer"
    : user.role === "MOTHER" ? "mother" : user.role === "DELIVERY_AGENT" ? "rider" : null;

  return (
    <div className={`customer-app-shell role-app-shell workspace-video-scene role-${user.role.toLowerCase()}`}>
      <AccountNavigation name={user.name} role={user.role} />
      <div className="workspace-video-media">
        <HeroFoodVideo />
      </div>
      {children}
      {asapRole && <div className="asap-role-footer"><AsapDeliveryNote role={asapRole}/></div>}
    </div>
  );
}
