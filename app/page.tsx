import {getCurrentUser} from "@/lib/auth";
import {SiteFooter} from "@/components/site-footer";
import {EditorialHome} from "@/components/editorial-home";
import type {Metadata} from "next";

const homeTitle = "Paustik – Homemade Food & Meal Subscriptions in Bhubaneswar";
const homeDescription = "Discover home-cooked meals and weekly subscriptions from mother-led kitchens in Bhubaneswar. Pilot delivery in PIN codes 751002 and 751006.";
const homeUrl = "https://paustik.in";
const homeImage = {
  url: "https://paustik.in/assets/odia-thali.webp",
  width: 1672,
  height: 941,
  alt: "Traditional Odia thali with home-style dishes",
  type: "image/webp",
};

export const metadata: Metadata = {
  title: {absolute: homeTitle},
  description: homeDescription,
  alternates: {canonical: homeUrl},
  openGraph: {
    type: "website",
    locale: "en_IN",
    siteName: "Paustik",
    title: homeTitle,
    description: homeDescription,
    url: homeUrl,
    images: [homeImage],
  },
  twitter: {
    card: "summary_large_image",
    title: homeTitle,
    description: homeDescription,
    images: [{url: homeImage.url, alt: homeImage.alt}],
  },
};

export default async function HomePage(){
  const user=await getCurrentUser();
  return <><EditorialHome/>{!user && <SiteFooter/>}</>;
}
