import {redirect} from "next/navigation";
import {getCurrentUser} from "@/lib/auth";
import {EditorialHome} from "@/components/editorial-home";

export default async function HomePage(){
  if (!await getCurrentUser()) redirect("/sign-in");
  return <EditorialHome/>;
}
