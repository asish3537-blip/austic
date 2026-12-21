"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { SignInForm } from "./auth-forms";
import { PasswordSignInForm } from "./recovery-forms";
import { EasySignIn } from "./easy-sign-in";
import { UiText } from "./ui-language";
import { AppIcon } from "./app-icon";

type Method = "phone" | "email" | "password" | "google";
type Channel = "sms" | "whatsapp";

export function GuidedSignIn({ rider, kitchen, asap, channels, emailEnabled, googleEnabled }: { rider: boolean; kitchen?: string; asap: boolean; channels: Channel[]; emailEnabled: boolean; googleEnabled: boolean }) {
  const methods: {key: Method; title: string; note: string}[] = [
    ...(!rider && channels.length ? [{key: "phone" as const, title: "Mobile verification code", note: channels.includes("whatsapp") ? "SMS or WhatsApp, as available" : "SMS code"}] : []),
    ...(emailEnabled ? [{key: "email" as const, title: "Email verification code", note: "No password needed"}] : []),
    {key: "password", title: "Email and password", note: "Use your existing account"},
    ...(!rider && googleEnabled ? [{key: "google" as const, title: "Continue with Google", note: "Use your Google account"}] : []),
  ];
  const [method, setMethod] = useState<Method | null>(methods.length === 1 ? methods[0].key : null);
  const methodRef = useRef<HTMLDivElement>(null);
  const [switchMessage, setSwitchMessage] = useState("");
  return <div className="auth-guided-flow" ref={methodRef}>
    {method === null ? <>
      <h2><UiText text={rider ? "Sign in to ASAP Delivery" : "Sign in to Paustik"}/></h2>
      <p className="form-note"><UiText text="Choose how to sign in. We’ll open your existing account."/></p>
      <div className="auth-methods">
        {methods.map(({key,title,note}) => <button type="button" key={key} className="auth-method" onClick={() => setMethod(key)}><span className="auth-method-icon"><AppIcon name={key === "phone" ? "route" : key === "password" ? "people" : key === "google" ? "globe" : "help"}/></span><span><strong><UiText text={title}/></strong><small><UiText text={note}/></small></span><span aria-hidden="true">→</span></button>)}
      </div>
    </> : <>
      {methods.length > 1 && <button className="auth-wizard-text auth-change-method" type="button" onClick={() => {if (methodRef.current?.querySelector('[aria-busy="true"]')) {setSwitchMessage("Please wait for your sign-in request to finish.");return;}setSwitchMessage("");setMethod(null);}}>← <UiText text="Change sign-in method"/></button>}
      {switchMessage && <p className="form-note" role="status"><UiText text={switchMessage}/></p>}
      {method === "phone" && <SignInForm kitchen={kitchen} asap={asap} channels={channels}/>}
      {method === "password" && <PasswordSignInForm guided rider={rider} kitchen={kitchen} asap={asap}/>}
      {method === "email" && <EasySignIn guided googleEnabled={false} emailEnabled kitchen={kitchen} asap={asap} rider={rider}/>}
      {method === "google" && <EasySignIn guided googleEnabled emailEnabled={false} kitchen={kitchen} asap={asap}/>}
    </>}
    <p className="auth-wizard-footer"><UiText text="New to Paustik?"/> <Link href={rider ? "/join/delivery" : asap ? "/sign-up?asap=1" : "/sign-up"}><UiText text="Create your account"/></Link></p>
    <div className="auth-entry-links">{!rider && <Link href="/sign-in?rider=1"><UiText text="ASAP rider sign in"/> →</Link>}<Link href="/admin-sign-in"><UiText text="Admin sign in"/></Link></div>
  </div>;
}
