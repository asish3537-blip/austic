"use client";
import {createContext,useContext,useEffect,useState,useRef,useCallback,type ReactNode} from "react";
import Link from "next/link";
import {usePathname} from "next/navigation";
import type {PendingCartGroup} from "@/lib/pending-customer-cart";
import {cartAdd,cartQuantity,cartGroups,lineKey,parseCart,type CartLine} from "@/lib/customer-cart";
import {UiText} from "./ui-language";

type Cart={lines:CartLine[];ready:boolean;pending:PendingCartGroup[];pendingLoading:boolean;pendingError:boolean;refreshPending:()=>void;add:(line:CartLine)=>void;remove:(key:string)=>void;quantity:(key:string,n:number)=>void;saveRequest:(key:string,id:string,version:number)=>void;clearRequest:(key:string)=>void};
const CartContext=createContext<Cart|null>(null);
export function useCustomerCart(){return useContext(CartContext);}
export function CustomerCartProvider({userId,children}:{userId:string;children:ReactNode}){
 const storageKey="paustik-cart-v2:"+userId,path=usePathname();
 const [pendingData,setPendingData]=useState<{userId:string;groups:PendingCartGroup[]}>({userId,groups:[]}),[pendingLoading,setPendingLoading]=useState(true),[pendingError,setPendingError]=useState(false);
 const pending=pendingData.userId===userId?pendingData.groups:[];
 const [pendingRevision,setPendingRevision]=useState(0);
 const refreshPending=useCallback(()=>setPendingRevision(n=>n+1),[]);
 useEffect(()=>{
  let controller:AbortController|null=null;
  async function load(){
   if(document.visibilityState!=="visible")return;
   controller?.abort();const current=new AbortController();controller=current;
   try{const r=await fetch("/api/customer/cart-pending",{cache:"no-store",signal:current.signal});if(!r.ok)throw Error();const d=await r.json();if(!current.signal.aborted){if(!Array.isArray(d.groups))throw Error();setPendingData({userId,groups:d.groups});setPendingError(false);}}catch{if(!current.signal.aborted)setPendingError(true);}finally{if(!current.signal.aborted)setPendingLoading(false);}
  }
  void load();window.addEventListener("paustik-cart-refresh",load);window.addEventListener("paustik-wallet-updated",load);window.addEventListener("pageshow",load);document.addEventListener("visibilitychange",load);
  const timer=setInterval(()=>{if(document.visibilityState==="visible"&&(path==="/customer/cart"||path==="/customer/checkout"))void load();},60000);
  return()=>{controller?.abort();clearInterval(timer);window.removeEventListener("paustik-cart-refresh",load);window.removeEventListener("paustik-wallet-updated",load);window.removeEventListener("pageshow",load);document.removeEventListener("visibilitychange",load);};
 },[userId,path,pendingRevision]);
 const [lines,setLines]=useState<CartLine[]>([]),[ready,setReady]=useState(false);
 const latest=useRef<CartLine[]>([]);
 useEffect(()=>{
  const controller=new AbortController();
  const timer=setTimeout(()=>{
   let saved:CartLine[]=[];try{saved=parseCart(JSON.parse(sessionStorage.getItem(storageKey)||"[]"));}catch{}latest.current=saved;setLines(saved);setReady(true);
   // Earlier cart versions did not store product kitchen IDs. Resolve them from the
   // authorised catalogue instead of grouping by a potentially ambiguous name.
   if(saved.some(line=>line.kind==="product"&&!line.kitchenId))void fetch("/api/marketplace/products",{cache:"no-store",signal:controller.signal}).then(async r=>{
    if(!r.ok||controller.signal.aborted)return;
    const data=await r.json();if(controller.signal.aborted||!Array.isArray(data.products))return;
    const ids=new Map<string,string>(data.products.filter((p:{id?:string;kitchenId?:string})=>typeof p.id==="string"&&typeof p.kitchenId==="string").map((p:{id:string;kitchenId:string})=>[p.id,p.kitchenId]));
    const updated=parseCart(latest.current.map(line=>line.kind==="product"&&!line.kitchenId&&ids.has(line.id)?{...line,kitchenId:ids.get(line.id)}:line));
    latest.current=updated;setLines(updated);try{sessionStorage.setItem(storageKey,JSON.stringify(updated));}catch{}
   }).catch(()=>{/* Never group unresolved products by display name. */});
  },0);return()=>{clearTimeout(timer);controller.abort();};
 },[storageKey]);
 const mutate=useCallback((update:(prev:CartLine[])=>CartLine[])=>{
  const next=update(latest.current);latest.current=next;setLines(next);
  try{sessionStorage.setItem(storageKey,JSON.stringify(next));}catch{/* In-memory cart remains usable. */}
 },[storageKey]);
 return <CartContext.Provider value={{lines,ready,pending,pendingLoading,pendingError,refreshPending,add:line=>mutate(prev=>cartAdd(prev,line)),remove:key=>mutate(prev=>prev.filter(line=>lineKey(line)!==key)),quantity:(key,n)=>mutate(prev=>cartQuantity(prev,key,n)),saveRequest:(key,id,version)=>mutate(prev=>prev.map(line=>lineKey(line)===key&&line.kind==="product"?{...line,requestId:id,requestVersion:version}:line)),clearRequest:key=>mutate(prev=>prev.map(line=>lineKey(line)===key&&line.kind==="product"?{...line,requestId:undefined,requestVersion:undefined}:line))}}>{children}</CartContext.Provider>;
}
export function CustomerCartButton({dashboard=false}:{dashboard?:boolean}={}){
 const cart=useCustomerCart();
 if(!cart)return null;
 const count=cartGroups(cart.lines).length+cart.pending.length;
 return <Link className={dashboard?"dashboard-cart-link":"paustik-header-cart"} href="/customer/cart">
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 3h2l3 12h12l3-9H5"/><circle cx="9" cy="20" r="1"/><circle cx="18" cy="20" r="1"/></svg><span className={dashboard?undefined:"visually-hidden"}><UiText text={dashboard?"Your cart":"Cart"}/></span><span aria-live="polite" aria-atomic="true">{(count>0||(dashboard&&cart.ready))&&<span className="paustik-cart-count">{count}</span>}</span>
 </Link>;
}
