"use client";
import {UiText} from "@/components/ui-language";
import {useState} from "react";

export function WorkspaceState({kind, title, description, onRetry}: {
  kind:"loading"|"empty"|"error"; title:string; description?:string; onRetry?:()=>void|Promise<void>
}) {
  const [retrying,setRetrying]=useState(false);
  async function retry(){
    if(retrying)return;
    if(!onRetry){window.location.reload();return;}
    setRetrying(true);
    try {await onRetry();} catch {/* The calling workspace retains its error state. */}
    finally {setRetrying(false);}
  }
  return <div className="workspace-state" data-kind={kind} role={kind==="error"?"alert":"status"} aria-busy={kind==="loading"||retrying}>
    <span className="workspace-state-icon" aria-hidden="true">{kind==="loading"?<span className="workspace-spinner"/>:kind==="error"?"!":"✓"}</span>
    <div><strong><UiText text={title}/></strong>{description&&<p><UiText text={description}/></p>}</div>
    {(onRetry||kind==="error")&&<button className="button button-quiet" type="button" disabled={retrying} onClick={()=>void retry()}><UiText text={retrying?"Refreshing…":"Try again"}/></button>}
  </div>;
}
