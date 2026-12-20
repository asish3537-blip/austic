
import {TastingInvite} from "@/components/tasting-invite";
import { getCurrentUser, roleHome } from "@/lib/auth";

import {loadKitchenDirectory} from "@/lib/customer-kitchens";
import {publicPilotEnabled} from "@/lib/pilot-catalog";
import {PublicKitchenBrowser} from "@/components/public-kitchen-browser";
export const metadata = {
  title:"Home-cooked meals in Bhubaneswar",
  description:"Browse menus and weekly meal plans from neighbourhood home kitchens in Bhubaneswar. Check meal availability and delivery for your address.",
  alternates:{canonical:"/browse"}
};
export const dynamic = "force-dynamic";

export default async function BrowsePage({searchParams}:{searchParams:Promise<{city?:string|string[];q?:string|string[]}>}) {
  const user = await getCurrentUser();

  const {city:query,q}=await searchParams;
  const search=typeof q==="string"?q.slice(0,100):"";
  const rawCity=typeof query==="string"&&query.trim()&&query.trim().length<=80?query.trim():"Bhubaneswar";
  const city=["ଭୁବନେଶ୍ୱର","भुवनेश्वर"].includes(rawCity)?"Bhubaneswar":rawCity;
  let kitchens:Awaited<ReturnType<typeof loadKitchenDirectory>>=[];
  let available=true;
  try{kitchens=await loadKitchenDirectory(city);}catch{available=false;}
  return <PublicKitchenBrowser invite={<TastingInvite/>} initialSearch={search} key={JSON.stringify([city,search])} kitchens={kitchens} city={city} available={available} practiceEnabled={publicPilotEnabled()} accountHome={user?roleHome(user):undefined} customer={user?.role==="CUSTOMER"}/>;
}
