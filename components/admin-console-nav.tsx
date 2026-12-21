"use client";
import {useState,Suspense} from "react";
import {UiText} from "@/components/ui-language";
import Link from "next/link";
import {usePathname,useSearchParams} from "next/navigation";
import styles from "./admin-console-nav.module.css";

const groups=[
 ["Customers", [["Customer accounts","audience"],["New today","audience?group=today"],["Orders","orders"],["Support history","support"],["App feedback","/feedback"]]],
 ["Paustik Kitchen",[["Kitchen accounts","audience?group=mothers"],["Kitchens & menus","menus"],["Kitchen quality","quality"],["Product marketplace","marketplace"]]],
 ["ASAP Delivery",[["ASAP riders","audience?group=riders"],["ASAP deliveries","asap"],["Dispatch & offers","dispatch"],["Operations map","map"],["Bulk delivery","bulk"],["ScooFoo schools","scoofoo"]]],
 ["Marketing",[["Email subscribers","audience?group=offers"],["Delivery campaigns","campaigns"],["First order audience","audience?group=first"]]],
 ["Finance",[["Analytics & pricing","analytics"],["Partner performance","performance"],["Partner earnings","earnings"],["Finance & activity","dashboard"],["Payment settings","payment-setup"]]],
 ["Administration",[["Accounts & roles","accounts"],["Security","security"],["App preview","app-preview"],["Test evidence","test-evidence"],["Demo marketplace & P&L","demo-marketplace"]]]
] as const;
function Menu(){
 const path=usePathname(),group=useSearchParams().get("group");
 const current=path==="/admin/audience"&&group&&["mothers","riders","today","offers","first"].includes(group)?path+"?group="+group:path;
 return <Sections key={current} current={current}/>;
}
function href(page:string){return page.startsWith("/")?page:"/admin/"+page}
function Sections({current}:{current:string}){
 const active=groups.findIndex(([,items])=>items.some(([,page])=>href(page)===current));
 const [open,setOpen]=useState(active);
 return <nav className={styles.menu} aria-label="Admin sections">
 <Link href="/admin/paustik-admin" aria-current={current==="/admin/paustik-admin"?"page":undefined}><UiText text="Overview"/></Link>
 {groups.map(([name,items],i)=><div key={name}>
 <button type="button" aria-expanded={open===i} aria-controls={"admin-links-"+i} onClick={()=>setOpen(open===i?-1:i)}>
  <UiText text={name}/><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.7"/></svg>
 </button>
 <div className={styles.links} hidden={open!==i} id={"admin-links-"+i}>
 {items.map(([label,page])=><Link key={page} href={href(page)} aria-current={current===href(page)?"page":undefined}><UiText text={label}/></Link>)}
 </div></div>)}
 </nav>
}
export function AdminConsoleNav(){return <Suspense fallback={<Link href="/admin/paustik-admin">Overview</Link>}><Menu/></Suspense>}
