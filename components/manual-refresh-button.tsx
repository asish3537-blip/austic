"use client";
import {useRef,useState} from "react";
import {UiText} from "@/components/ui-language";

export function ManualRefreshButton({refresh,label="Refresh orders",className="button button-small"}:{refresh:()=>Promise<unknown>;label?:string;className?:string}){
 const inFlight=useRef(false);
 const [pending,setPending]=useState(false);
 async function run(){
  if(inFlight.current)return;
  inFlight.current=true;setPending(true);
  try{await refresh();}finally{inFlight.current=false;setPending(false);}
 }
 return <button type="button" className={className} disabled={pending} aria-busy={pending} onClick={()=>void run()}><UiText text={pending?"Refreshing…":label}/></button>;
}
