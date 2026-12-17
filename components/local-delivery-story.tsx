import {GuestOnly} from "@/components/session-view";
import Link from "next/link";
import {AppIcon} from "@/components/app-icon";
import {UiText} from "@/components/ui-language";

export function LocalDeliveryStory({guide=false}:{guide?:boolean}){return <section className="local-delivery-story eh-container" id="local-delivery" aria-labelledby="local-delivery-title">
 <span className="eh-eyebrow"><UiText text="Made nearby. Delivered locally."/></span>
 <h2 id="local-delivery-title"><UiText text="Your kitchen, your neighbourhood, your delivery."/></h2>
 <p><UiText text="Order one meal or plan ahead. Food follows the kitchen’s published preparation time, with local delivery subject to coverage and partner availability."/></p>
 <div className="delivery-time-note"><AppIcon name="route"/><div><h3><UiText text="Choose a delivery time that fits your day"/></h3><p><UiText text="Compare nearby kitchens and choose from their listed delivery times. A kitchen may offer 12:30 or 13:30; other kitchens may offer different times. Options depend on the kitchen, date and available portions. Confirm the delivery estimate at checkout."/></p></div></div><ol className="local-delivery-steps">
  <li><AppIcon name="meal"/><h3><UiText text="Choose what’s available"/></h3><p><UiText text="See today’s portions, preparation time and delivery estimate before ordering. Ready food can be ordered while stock lasts; a subscription is optional."/></p></li>
  <li><AppIcon name="home"/><h3><UiText text="Prepared and packed with care"/></h3><p><UiText text="The Mother Kitchen prepares your order and marks it ready for pickup. Preparation and handover photos appear in the order timeline when uploaded."/></p></li>
  <li><AppIcon name="jobs"/><h3><UiText text="Picked up by an ASAP Delivery partner"/></h3><p><UiText text="Approved delivery partners go online, review eligible ready orders in their area, accept a pickup and bring it to the customer. Follow pickup and delivery in your account."/></p></li>
 </ol>
 <p className="kitchen-trust-note"><UiText text="Know who is cooking: explore the Mother Kitchen’s profile, menu and available details. Use order support for questions about your meal or delivery."/></p><div className="local-delivery-actions"><Link className="button" href={guide?"#pickup-steps":"/delivery-guide"}><UiText text={guide?"Before your first pickup":"How ASAP Delivery works"}/> →</Link><GuestOnly><Link className="button button-light" href="/join/delivery"><UiText text="Become a Delivery Partner"/> →</Link></GuestOnly></div>
 </section>;}

export function HomepageRoles(){return <section className="homepage-roles eh-container" aria-labelledby="homepage-roles-title">
 <h2 id="homepage-roles-title"><UiText text="A place for customers, kitchens and delivery partners."/></h2>
 <div className="homepage-role-grid" id="for-mothers">
  <article><AppIcon name="meal"/><h3><UiText text="For customers"/></h3><p><UiText text="Find meals and homemade foods, choose a delivery time and follow your order."/></p><Link href="/browse"><UiText text="Browse meals"/> →</Link><Link href="/customer/orders"><UiText text="Your orders"/> →</Link></article>
  <article id="role-mother"><AppIcon name="home"/><h3><UiText text="For Mother Kitchens"/></h3><p><UiText text="Publish menus, set portions and preparation times, receive orders and hand packed food to a delivery partner."/></p><GuestOnly><Link href="/join/mother"><UiText text="Become a Mother Kitchen Partner"/> →</Link></GuestOnly><Link href="/mother-guide"><UiText text="Start your Mother Kitchen"/> →</Link><Link href="/mother/dashboard"><UiText text="Open your kitchen"/> →</Link></article>
  <article><AppIcon name="jobs"/><h3><UiText text="For delivery partners"/></h3><p><UiText text="Deliver locally when you are available. Partner approval and service-area coverage are required; available jobs vary."/></p><Link href="/delivery-guide"><UiText text="Explore local delivery"/> →</Link><GuestOnly><Link href="/join/delivery"><UiText text="Become a Delivery Partner"/> →</Link></GuestOnly><Link href="/delivery/dashboard"><UiText text="Open delivery workspace"/> →</Link></article>
 </div></section>;}
