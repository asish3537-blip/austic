import {UiText} from "@/components/ui-language";
import { requireAuthenticatedUser } from "@/lib/auth";
import { ScoofooWorkspace } from "@/components/scoofoo-workspace";
import Link from "next/link";
export default async function Page(){const user=await requireAuthenticatedUser();return <main className="sf-shell"><div className="sf-workspace-head"><div><Link href="/asap" className="sf-brand"><UiText text="Scoo"/><span><UiText text="Foo"/></span><small><UiText text="by ASAP Delivery"/></small></Link><h1><UiText text={user.role==="DELIVERY_AGENT"?"Your school delivery route":"Home to school tiffins"}/></h1><p><UiText text="ASAP Delivery takes home-packed tiffins to an authorised adult at reception."/></p></div><Link href="/school-desk"><UiText text="School reception desk →"/></Link></div><ScoofooWorkspace role={user.role}/></main>;}
