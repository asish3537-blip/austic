"use client";
import {useEffect,useState} from "react";
import {WorkspaceState} from "@/components/workspace-state";
export default function Loading(){
  const [slow,setSlow]=useState(false);
  useEffect(()=>{
    const timer=window.setTimeout(()=>setSlow(true),10000);
    return ()=>window.clearTimeout(timer);
  },[]);
  return <main className="dashboard-shell"><WorkspaceState kind={slow?"error":"loading"} title={slow?"This is taking longer than usual":"Loading your workspace…"} description="Your account and saved orders are unchanged."/></main>;}
