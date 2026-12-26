"use client";
import {createContext,useContext,useEffect,useState,useRef,useCallback,type ReactNode} from "react";
import Link from "next/link";
import {cartAdd,cartQuantity,lineKey,parseCart,type CartLine} from "@/lib/customer-cart";
import {UiText} from "./ui-language";

type Cart={lines:CartLine[];ready:boolean;add:(line:CartLine)=>void;remove:(key:string)=>void;quantity:(key:string,n:number)=>void;saveRequest:(key:string,id:string,version:number)=>void;clearRequest:(key:string)=>void};
const CartContext=createContext<Cart|null>(null);
export function useCustomerCart(){return useContext(CartContext);}
export function CustomerCartProvider({userId,children}:{userId:string;children:ReactNode}){
 const storageKey="paustik-cart-v2:"+userId;
 const [lines,setLines]=useState<CartLine[]>([]),[ready,setReady]=useState(false);
 const latest=useRef<CartLine[]>([]);
 useEffect(()=>{const timer=setTimeout(()=>{let saved:CartLine[]=[];try{saved=parseCart(JSON.parse(sessionStorage.getItem(storageKey)||"[]"));}catch{}latest.current=saved;setLines(saved);setReady(true);},0);return()=>clearTimeout(timer);},[storageKey]);
 const mutate=useCallback((update:(prev:CartLine[])=>CartLine[])=>{
  const next=update(latest.current);latest.current=next;setLines(next);
  try{sessionStorage.setItem(storageKey,JSON.stringify(next));}catch{/* In-memory cart remains usable. */}
 },[storageKey]);
 return <CartContext.Provider value={{lines,ready,add:line=>mutate(prev=>cartAdd(prev,line)),remove:key=>mutate(prev=>prev.filter(line=>lineKey(line)!==key)),quantity:(key,n)=>mutate(prev=>cartQuantity(prev,key,n)),saveRequest:(key,id,version)=>mutate(prev=>prev.map(line=>lineKey(line)===key&&line.kind==="product"?{...line,requestId:id,requestVersion:version}:line)),clearRequest:key=>mutate(prev=>prev.map(line=>lineKey(line)===key&&line.kind==="product"?{...line,requestId:undefined,requestVersion:undefined}:line))}}>{children}</CartContext.Provider>;
}
export function CustomerCartButton({dashboard=false}:{dashboard?:boolean}={}){
 const cart=useCustomerCart();
 if(!cart)return null;
 const count=cart.lines.reduce((sum,line)=>sum+line.quantity,0);
 return <Link className={dashboard?"dashboard-cart-link":"paustik-header-cart"} href="/customer/cart">
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 3h2l3 12h12l3-9H5"/><circle cx="9" cy="20" r="1"/><circle cx="18" cy="20" r="1"/></svg><span className={dashboard?undefined:"visually-hidden"}><UiText text={dashboard?"Your cart":"Cart"}/></span><span aria-live="polite" aria-atomic="true">{(count>0||(dashboard&&cart.ready))&&<span className="paustik-cart-count">{count}</span>}</span>
 </Link>;
}
