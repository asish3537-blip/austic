import {TastingInvite} from "@/components/tasting-invite";
import { getCurrentUser, roleHome } from "@/lib/auth";
import Image from "next/image";
import Link from "next/link";
import {AppFeatureShowcase} from "@/components/app-feature-showcase";
import {AppIcon} from "@/components/app-icon";
import {AsapDeliveryNote} from "@/components/asap-delivery-brand";
import {FeaturedKitchens} from "@/components/featured-kitchens";
import {HeroFoodVideo} from "@/components/hero-food-video";
import {SupportLinks} from "@/components/support-links";
import {UiText} from "@/components/ui-language";

export async function EditorialHome() {
  const user = await getCurrentUser();
  return <main className="editorial-home">
    <div className="home-opening">
      <HeroFoodVideo/>
      <section className="eh-hero eh-container" aria-labelledby="eh-title">
        <div className="home-role-copy customer-intro">
          <h1 id="eh-title"><UiText text="A little home. In every meal."/></h1>
          <p><UiText text="Find nearby Mother Kitchens, choose a meal and delivery time, then follow your order."/></p>
          <div className="home-account-links">
            <Link className="button" href="/browse"><UiText text="Browse meals"/> →</Link>
            {user ? (
              <Link href={roleHome(user)}><UiText text="My account"/> →</Link>
            ) : (
              <>
                <Link href="/sign-in"><UiText text="Sign in"/></Link>
                <Link href="/sign-up"><UiText text="Create your account"/></Link>
              </>
            )}
          </div>
        </div>
      </section>
      <TastingInvite/>
      <div className="eh-container home-asap customer-services">
        <AsapDeliveryNote role="home"/>
        <Link className="start-kitchen" href="/mother-guide" id="role-mother">
          <Image src="/assets/paustik-kitchen-poster-v2.webp" alt="" width={54} height={54}/>
          <UiText text="Start a Mother Kitchen"/><span aria-hidden="true">→</span>
        </Link>
      </div>
      <div id="meal-plans"><AppFeatureShowcase/></div>
    </div>
    <section className="eh-container school-shortcut">
      <Link href="/scoofoo"><AppIcon name="school"/><UiText text="ScooFoo school tiffins"/> →</Link>
    </section>
    <FeaturedKitchens/>
    <div className="eh-container home-preview-links"><SupportLinks showWhatsApp={false}/></div>
  </main>;
}
