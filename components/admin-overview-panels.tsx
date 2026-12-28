import Link from "next/link";
import { UiText } from "@/components/ui-language";

type QueueItem = { title: string; value: number; href: string; urgent?: boolean };
export function AdminAttentionQueue({items}:{items:QueueItem[]}) {
  return <section className="ops-section" aria-labelledby="ops-attention-heading">
    <div className="ops-section-heading"><h2 id="ops-attention-heading"><UiText text="Needs your attention"/></h2><small><UiText text="Open records · all dates unless marked today"/></small></div>
    <div className="ops-attention-grid">
      {items.map(item=><Link prefetch={false} key={item.title} href={item.href} className="ops-attention" data-active={item.value>0?"true":"false"} data-urgent={item.urgent?"true":"false"}>
        <span><UiText text={item.title}/></span><strong>{item.value}</strong><span className="ops-arrow" aria-hidden="true">→</span>
      </Link>)}
    </div>
  </section>;
}
const workspaces = [
  { title:"Customers & subscriptions", links:[["Customer accounts","/admin/audience"],["Orders","/admin/orders"],["Support history","/admin/support"]] },
  { title:"Mother kitchens", links:[["Kitchen accounts","/admin/audience?group=mothers"],["Kitchens & menus","/admin/menus"],["Kitchen quality","/admin/quality"],["Product marketplace","/admin/marketplace"]] },
  { title:"Delivery operations", links:[["ASAP riders","/admin/audience?group=riders"],["Dispatch & offers","/admin/dispatch"],["Operations map","/admin/map"],["ASAP deliveries","/admin/asap"],["Bulk delivery","/admin/bulk"],["ScooFoo schools","/admin/scoofoo"]] },
  { title:"Payments & finance", links:[["Partner earnings","/admin/earnings"],["Analytics & pricing","/admin/analytics"],["Payment settings","/admin/payment-setup"],["Partner performance","/admin/performance"]] },
  { title:"Growth & marketing", links:[["Coupons & vouchers","/admin/dispatch#coupons-vouchers"],["Delivery campaigns","/admin/campaigns"],["Email subscribers","/admin/audience?group=offers"],["App feedback","/feedback"]] },
  { title:"Administration & testing", links:[["Accounts & roles","/admin/accounts"],["Security","/admin/security"],["App preview","/admin/app-preview"],["Test evidence","/admin/test-evidence"]] },
] as const;
export function AdminWorkspaceShortcuts(){
  return <section className="ops-section" aria-labelledby="ops-workspace-heading"><div className="ops-section-heading"><h2 id="ops-workspace-heading"><UiText text="Manage Paustik"/></h2></div>
    <div className="ops-workspace-grid">{workspaces.map(group=><article key={group.title} className="ops-workspace">
      <h3><UiText text={group.title}/></h3><nav aria-label={group.title}>{group.links.map(([title,href])=><Link href={href} prefetch={false} key={href}><UiText text={title}/><span aria-hidden="true">→</span></Link>)}</nav>
    </article>)}</div>
  </section>;
}
type Check = { title:string; status:string; ready:boolean };
export function AdminReadiness({checks, capturedAt}:{checks:Check[];capturedAt:string|null}){
  return <section className="ops-section ops-readiness" aria-labelledby="ops-qa-heading">
    <div className="ops-section-heading"><h2 id="ops-qa-heading"><UiText text="App readiness"/></h2><Link prefetch={false} href="/admin/payment-setup"><UiText text="Payment settings"/> →</Link></div>
    <div className="ops-check-grid">{checks.map(check=><div key={check.title} className="ops-check"><span><UiText text={check.title}/></span><strong data-ready={check.ready?"true":"false"}><UiText text={check.status}/></strong></div>)}</div>
    <p><UiText text="Configuration checks only. Live email, checkout, refunds, bank transfers and delivery still require end-to-end testing."/></p>
    <div className="ops-qa-links"><Link prefetch={false} href="/admin/app-preview"><UiText text="Preview the app"/> →</Link><Link prefetch={false} href="/admin/test-evidence"><UiText text="Saved test evidence"/> · {capturedAt ? new Date(capturedAt).toLocaleDateString("en-IN",{timeZone:"Asia/Kolkata"}) : <UiText text="Not recorded"/>} →</Link></div>
    <p><UiText text="Saved evidence is an isolated test run, not proof of the latest live release."/></p>
  </section>;
}
