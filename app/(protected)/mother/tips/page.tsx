import Link from "next/link";
import {requireRole} from "@/lib/auth";
import {kitchenTips} from "@/lib/kitchen-tips";
import {KitchenTipCard} from "@/components/kitchen-tip-partner";
import {UiText} from "@/components/ui-language";
export const dynamic="force-dynamic";
export default async function MotherTips({searchParams}:{searchParams:Promise<{page?:string}>}){
 const a=await requireRole("MOTHER"),params=await searchParams;const page=Math.min(1000,Math.max(1,Math.floor(Number(params.page)||1)));
 const config=kitchenTips.configMode(),data=config?await kitchenTips.list(a,page):{rows:[],more:false,mode:"live"};
 return <main className="dashboard-shell"><h1><UiText text="Kitchen tips"/></h1><p><UiText text="Admin reviews every transfer."/></p>
 {!config&&<p><UiText text="Tip checkout is currently unavailable."/></p>}
 {data.mode==="test"&&<p className="pk-tip-test"><UiText text="Test mode · no real money"/></p>}
 {data.rows.map(row=><KitchenTipCard key={row.id} row={row} admin={false} enabled={!!config}/>)}
 {config&&!data.rows.length&&<p><UiText text="No tips yet"/></p>}
 <nav className="pk-tip-actions">{page>1&&<Link className="button button-small button-quiet" href={"?page="+(page-1)}><UiText text="Previous"/></Link>}{data.more&&<Link className="button button-small button-quiet" href={"?page="+(page+1)}><UiText text="Next"/></Link>}</nav>
 </main>;
}
