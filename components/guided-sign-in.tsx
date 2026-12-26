"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { SignInForm } from "./auth-forms";
import { PasswordSignInForm } from "./recovery-forms";
import { EasySignIn } from "./easy-sign-in";
import { UiText } from "./ui-language";

type Method = "phone" | "email" | "password";
type Channel = "sms" | "whatsapp";

export function GuidedSignIn({ rider, kitchen, asap, channels, emailEnabled, googleEnabled }: { rider: boolean; kitchen?: string; asap: boolean; channels: Channel[]; emailEnabled: boolean; googleEnabled: boolean }) {
  const methods = [
    ...(emailEnabled ? ["email" as const] : []),
    "password" as const,
    ...(!rider && channels.length ? ["phone" as const] : []),
  ];
  const [method, setMethod] = useState<Method>(emailEnabled ? "email" : "password");
  const [email, setEmail] = useState("");
  const [switchMessage, setSwitchMessage] = useState("");
  const methodRef = useRef<HTMLDivElement>(null);
  const title: Record<Method,string> = {email:"Sign in to Paustik",password:"Use your password",phone:"Mobile verification code"};
  const methodLabel: Record<Method,string> = {email:"Use email code",password:"Use username or email and password",phone:"Mobile verification code"};
  const alternatives = methods.filter(m => m !== method && m !== "email" && m !== "password");
  function change(next:Method) {
    if (methodRef.current?.querySelector('[aria-busy="true"]')) {
      setSwitchMessage("Please wait for your sign-in request to finish."); return;
    }
    setSwitchMessage(""); setMethod(next);
  }
  return <div className="auth-guided-flow entry-sign-in">
    <div ref={methodRef}>
      {!rider && !asap && !kitchen && <h2><UiText text="Sign in to Paustik"/></h2>}
      {googleEnabled && <EasySignIn compact guided googleEnabled emailEnabled={false} kitchen={kitchen} asap={asap}/>}
      {!rider && !asap && !kitchen && <nav className="entry-earn" aria-label="Earn with Paustik">
        <strong><UiText text="Earn with Paustik"/></strong>
        <Link href="/sign-up?earn=MOTHER"><UiText text="Mother Kitchen"/> →</Link>
        <Link href="/sign-up?earn=DELIVERY_AGENT">ASAP Delivery →</Link>
      </nav>}
      {method !== "phone" && (googleEnabled || method==="password" || rider || asap || kitchen) && <h2><UiText text={method==="email"&&googleEnabled?"Use email code":title[method]}/></h2>}
      {method === "phone" && <SignInForm kitchen={kitchen} asap={asap} channels={channels}/>}
      {method === "password" && <PasswordSignInForm compact initialIdentifier={email} onIdentifierChange={value=>setEmail(value.includes("@")?value:email)} rider={rider} kitchen={kitchen} asap={asap}/>}
      {method === "email" && <EasySignIn compact guided initialEmail={email} onEmailChange={setEmail} googleEnabled={false} emailEnabled kitchen={kitchen} asap={asap} rider={rider}/>}
    </div>
    {switchMessage && <p className="form-note" role="status"><UiText text={switchMessage}/></p>}
    <div className="entry-methods">
      {methods.filter(m => m !== method && (m === "email" || m === "password")).map(m =>
        <button type="button" key={m} className="entry-method" onClick={()=>change(m)}><UiText text={methodLabel[m]}/></button>
      )}
      {alternatives.length>0 && <details><summary><UiText text="Other sign-in methods"/></summary>{alternatives.map(m=><button type="button" className="entry-method" key={m} onClick={()=>change(m)}><UiText text={methodLabel[m]}/></button>)}</details>}
    </div>
    <div className="entry-registration">
      <small><UiText text="New to Paustik?"/></small>
      <Link className="entry-create" href={rider?"/join/delivery":asap?"/sign-up?asap=1":"/sign-up"}><UiText text="Create your account"/></Link>
      <Link className="entry-admin-link" href="/admin-sign-in"><UiText text="Admin sign in"/></Link>
    </div>
  </div>;
}
