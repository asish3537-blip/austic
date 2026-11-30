"use client";
import Link from "next/link";
import type {ReactNode} from "react";

/** A normal logo click keeps the current page, query, account and form state. */
export function ScrollToTopLink({href,className,ariaLabel,children}:{href:string;className?:string;ariaLabel:string;children:ReactNode}){
 return <Link href={href} className={className} aria-label={ariaLabel} title="Back to top" onClick={event=>{
  if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  event.preventDefault();
  window.scrollTo({top:0,left:0,behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
 }}>{children}</Link>;
}
