import {getCurrentUser} from "@/lib/auth";
import {SiteFooter} from "@/components/site-footer";
import {EditorialHome} from "@/components/editorial-home";

export default async function HomePage(){
  const user=await getCurrentUser();
  return <><EditorialHome/>{!user && <SiteFooter/>}</>;
}
