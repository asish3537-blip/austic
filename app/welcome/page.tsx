import Link from "next/link";
import Image from "next/image";
import { UiText } from "@/components/ui-language";

export const metadata = { title:"Welcome to Paustik", robots:{index:false,follow:true} };

export default function WelcomePage() {
  return <main className="dashboard-shell"><section className="dashboard-card">
    <Image src="/assets/paustik-green-k-wordmark.png" width={140} height={68} alt="Paustik"/>
    <h1><UiText text="Welcome to Paustik"/></h1>
    <p><UiText text="Set your delivery location to discover nearby kitchens and explore homemade food."/></p>
    <Link className="button" href="/customer/dashboard"><UiText text="Explore kitchens"/></Link>
    <p><Link href="/account/settings#email-preferences"><UiText text="Email preferences"/></Link> · <Link href="/privacy"><UiText text="Privacy policy"/></Link> · <Link href="/help"><UiText text="Help & support"/></Link></p>
  </section></main>;
}
