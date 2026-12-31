"use client";
import Link from "next/link";
import {useCustomerCart} from "./customer-cart-provider";
import {useUiLanguage} from "./ui-language";

export function MealQuantity({id,stock}:{id:string;stock:number}){
 const cart=useCustomerCart(),{t}=useUiLanguage();
 const line=cart?.lines.find(l=>l.kind==="meal"&&l.id===id);
 if(!cart||!line)return null;
 const key="meal:"+id,n=line.quantity;
 return <div className="pk-meal-count" role="group" aria-label={line.name}>
  <button type="button" aria-label={t(n===1?"Remove":"Decrease quantity")} onClick={()=>n===1?cart.remove(key):cart.quantity(key,n-1)}>−</button>
  <Link href="/customer/cart" aria-label={t("View cart")+" · "+n}><strong aria-live="polite">{n}</strong></Link>
  <button type="button" aria-label={t("Increase quantity")} disabled={n>=Math.min(5,stock,line.max??5)} onClick={()=>cart.quantity(key,n+1)}>+</button>
 </div>;
}
