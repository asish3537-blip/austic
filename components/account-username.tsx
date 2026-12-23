"use client";
import {useEffect,useState,type FormEvent} from "react";
import Link from "next/link";
import {UiText} from "@/components/ui-language";

export function AccountUsername(){
  const [loaded,setLoaded]=useState(false),[username,setUsername]=useState<string|null>(null),[verified,setVerified]=useState(false);
  const [value,setValue]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState(""),[saved,setSaved]=useState(false);
  useEffect(()=>{
    const controller=new AbortController();
    fetch("/api/account/username",{cache:"no-store",signal:controller.signal}).then(async r=>{
      const data=await r.json();if(!r.ok)throw Error(data.error||"Username could not load.");
      setUsername(data.username);setVerified(data.verified);setLoaded(true);
    }).catch(e=>{if(!controller.signal.aborted)setError(e instanceof Error?e.message:"Username could not load.");});
    return ()=>controller.abort();
  },[]);
  async function save(event:FormEvent<HTMLFormElement>){
    event.preventDefault();if(busy)return;
    setBusy(true);setError("");
    try{
      const result=await fetch("/api/account/username",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({username:value})});
      const data=await result.json();if(!result.ok)throw Error(data.error||"Username could not be saved.");
      setUsername(data.username);setSaved(true);
    }catch(e){setError(e instanceof Error?e.message:"Username could not be saved.");}finally{setBusy(false);}
  }
  return <section className="account-settings-card" id="username">
    <h2><UiText text="Sign-in username"/></h2>
    {error&&<p role="alert"><UiText text={error}/></p>}
    {saved&&<p role="status"><UiText text="Username saved."/></p>}
    {!loaded&&!error&&<p><UiText text="Loading…"/></p>}
    {loaded&&(username?<><p><strong>{username}</strong></p><p><UiText text="Use this username or your email to sign in to all your Paustik workspaces."/></p></>:verified?<form className="workspace-form" onSubmit={save}>
      <label><UiText text="Choose a username"/><input autoComplete="username" autoCapitalize="none" spellCheck={false} name="username" pattern="[A-Za-z0-9][A-Za-z0-9._\-]{2,31}" minLength={3} maxLength={32} required value={value} onChange={event=>setValue(event.target.value)} disabled={busy}/></label>
      <small><UiText text="Choose carefully. Your username is shared across your workspaces and cannot be changed here."/></small>
      <button className="button" disabled={busy}><UiText text={busy?"Saving…":"Save username"}/></button>
    </form>:<p><UiText text="Verify your email before choosing a username."/></p>)}
    {loaded&&<Link className="text-link" href="/forgot-password"><UiText text="Set or reset your password"/> →</Link>}
  </section>;
}
