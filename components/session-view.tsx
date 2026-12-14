"use client";
import {createContext, useContext, useEffect, type ReactNode} from "react";
import {useRouter} from "next/navigation";

const Member = createContext(false);

export function SessionView({identity,children}:{identity:string|null;children:ReactNode}){
  const router=useRouter();
  useEffect(()=>{
    let current:AbortController|undefined;
    async function sync(){
      if(document.hidden)return;
      current?.abort();
      current=new AbortController();
      try {
        const response=await fetch("/api/auth/session",{cache:"no-store",signal:current.signal});
        if(!response.ok&&response.status!==401)return;
        const {user}=await response.json();
        const next=user?[user.id,user.role,user.status].join(":"):null;
        if(next!==identity)router.refresh();
      }catch{/* Keep the server-rendered account during a network interruption. */}
    }
    function restore(event:PageTransitionEvent){if(event.persisted)void sync();}
    document.addEventListener("visibilitychange",sync);
    window.addEventListener("pageshow",restore);
    return ()=>{
      current?.abort();
      document.removeEventListener("visibilitychange",sync);
      window.removeEventListener("pageshow",restore);
    };
  },[identity,router]);
  return <Member.Provider value={!!identity}>{children}</Member.Provider>;
}

export function GuestOnly({children,fallback=null}:{children:ReactNode;fallback?:ReactNode}){
  return useContext(Member)?fallback:children;
}
