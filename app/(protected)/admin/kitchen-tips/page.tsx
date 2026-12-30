import Link from "next/link";
import {requireRole} from "@/lib/auth";
import {kitchenTips} from "@/lib/kitchen-tips";
import {KitchenTipCard} from "@/components/kitchen-tip-partner";
export const dynamic="force-dynamic";
export default async function AdminKitchenTips({searchParams}:{searchParams:Promise<{page?:string}>}){
 const a=await requireRole("ADMIN"),params=await searchParams;const page=Math.min(1000,Math.max(1,Math.floor(Number(params.page)||1)));
 const cfg=kitchenTips.configMode(),data=cfg?await kitchenTips.list(a,page):{rows:[],more:false,mode:"live"};
 return <main className="console-page"><div className="console-page-head"><div><h1>Mother Kitchen tips</h1><p>Separate gratuities, full original-source refunds and manually verified UPI receipts. No automated transfers.</p></div><Link href="/admin/earnings" className="button button-quiet">Earnings</Link></div>
 <p>{cfg==="test"?"Test mode · no real money":kitchenTips.collectionEnabled()?"Live tip collection enabled": "Tip collection disabled. Provider and encryption setup must be verified before activation."}</p>
 {data.rows.map(row=><KitchenTipCard key={row.id} row={row} admin enabled={!!cfg}/>)}
 {!data.rows.length&&<p>No kitchen tips recorded.</p>}
 <nav className="pk-tip-actions">{page>1&&<Link className="button button-small button-quiet" href={"?page="+(page-1)}>Previous</Link>}{data.more&&<Link className="button button-small button-quiet" href={"?page="+(page+1)}>Next</Link>}</nav></main>;
}
