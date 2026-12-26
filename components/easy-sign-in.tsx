"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Script from "next/script";
import Link from "next/link";
import { afterSignIn } from "@/lib/kitchen-handoff";
import {useUiLanguage} from "@/components/ui-language";
import {WizardProgress} from "./auth-wizard";

type GoogleIdentity = { initialize(options: { client_id: string; nonce: string; callback: (result: { credential: string }) => void }): void; renderButton(node: HTMLElement, options: Record<string, unknown>): void };
declare global { interface Window { google?: { accounts: { id: GoogleIdentity } } } }

export function EasySignIn({ googleEnabled, emailEnabled, kitchen, initialError, registration = false, scoofoo = false, asap = false, emailFirst = false, rider = false, signup, guided = false, compact = false, initialEmail = "", onEmailChange }: { rider?:boolean; signup?: {email:string;emailSent:boolean;message:string}; googleEnabled: boolean; emailEnabled: boolean; kitchen?: string; initialError?: string; registration?: boolean; scoofoo?: boolean; asap?: boolean; emailFirst?: boolean; guided?: boolean; compact?: boolean; initialEmail?: string; onEmailChange?: (value:string)=>void }) {
  const {t,language}=useUiLanguage();
  const offerChoice = useRef<HTMLInputElement>(null);
  const googleButton = useRef<HTMLDivElement>(null);
  const codeInput=useRef<HTMLInputElement>(null);
  const verifying = useRef(false);
  const [ready, setReady] = useState(false);
  const [googleAttempt, setGoogleAttempt] = useState(0);
  const [email, setEmail] = useState(signup?.email || initialEmail);
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(Boolean(signup?.emailSent));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initialError || "");
  const [message, setMessage] = useState(signup?.message || "");
  const [resendAt, setResendAt] = useState(() => signup?.emailSent ? Date.now() + 60000 : 0);
  const [remaining,setRemaining]=useState(signup?.emailSent ? 60 : 0);

  useEffect(()=>{if(sent)codeInput.current?.focus();},[sent]);
  useEffect(()=>{if(!resendAt)return;const tick=()=>setRemaining(Math.max(0,Math.ceil((resendAt-Date.now())/1000)));const timer=setInterval(tick,1000);return()=>clearInterval(timer);},[resendAt]);

  useEffect(() => {
    if (!ready || !googleEnabled || !window.google?.accounts?.id || !googleButton.current) return;
    let cancelled = false;
    async function initialize() {
      try {
        const response = await fetch("/api/auth/google/challenge", { method: "POST" });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        if (cancelled || !googleButton.current || !window.google) return;
        window.google.accounts.id.initialize({ client_id: data.clientId, nonce: data.nonce, callback: async ({ credential }) => {
          if (cancelled) return;
          setBusy(true); setError("");
          try {
            const result = await fetch("/api/auth/google/token", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ credential, language, offerEmails: offerChoice.current?.checked === true }) });
            const body = await result.json();
            if (!result.ok) throw new Error(body.error);
            window.location.assign(afterSignIn(body.destination, kitchen, scoofoo, asap));
          } catch (cause) { setError(cause instanceof Error ? cause.message : "Google sign-in failed. Reload to try again, or use email."); setBusy(false); setGoogleAttempt(n => n + 1); }
        } });
        googleButton.current.replaceChildren();
        window.google.accounts.id.renderButton(googleButton.current, { type: "standard", theme: "outline", size: "large", text: "continue_with", shape: "rectangular",locale:language });
      } catch { if (!cancelled) setError("Google sign-in could not load. Use email, or reload to try again."); }
    }
    void initialize();
    return () => { cancelled = true; };
  }, [ready, googleEnabled, kitchen,language,googleAttempt, scoofoo, asap]);

  async function requestCode() {
    setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/auth/email-code/request", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      setSent(true); setCode(""); setMessage(body.message); setRemaining(60);setResendAt(Date.now() + 60_000);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not send your code. Try again."); }
    finally { setBusy(false); }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!sent) { await requestCode(); return; }
    await verifyCode(code);
  }
  async function verifyCode(value: string) {
    if (verifying.current || busy || !/^\d{6}$/.test(value)) return;
    verifying.current = true;
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/auth/email-code/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, code: value }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      window.location.assign(afterSignIn(body.destination, kitchen, scoofoo, asap));
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not sign in. Try again."); verifying.current = false; setBusy(false); }
  }
  const googleOption = googleEnabled && <div className="easy-sign-in-google"><Script src="https://accounts.google.com/gsi/client" strategy="afterInteractive" onReady={() => setReady(true)} onError={() => setError("Google could not load. Use email instead.")} /><div className="easy-google-button" ref={googleButton} aria-label={t("Continue with Google")} /><p className="sign-in-method-note">{t("New here? Google creates your customer account. Already registered? Sign in with the same email.")}</p>
    <label className="entry-offers"><input type="checkbox" ref={offerChoice}/> {t("Email me Paustik offers")}</label><small>{t("New accounts only. Manage offers in your profile.")}</small>
  </div>;
  return <section className="easy-sign-in" aria-label={t("Quick sign-in")} aria-busy={busy}>
    {!compact && <h2>{t(signup ? "Verify your email" : registration ? "Get started with Google" : "Sign in with ease")}</h2>}{guided && emailEnabled && (!compact || sent) && <WizardProgress steps={["Email", "Verify"]} current={sent ? 1 : 0}/>}{!guided && !signup && <p>{t("Choose the sign-in method that suits you.")}</p>}
    {!emailFirst && googleOption}
    {!emailFirst && googleEnabled && emailEnabled && <div className="sign-in-separator">{t("or continue with email")}</div>}
    {error && <p className="form-alert" role="alert">{t(error)}</p>}
    {googleEnabled && /Google|Sign-in expired/.test(error) && <button type="button" className="sign-in-resend" disabled={busy} onClick={() => { if (!ready || !window.google) { window.location.reload(); return; } setError(""); setGoogleAttempt(attempt => attempt + 1); }}>{t("Refresh Google sign-in")}</button>}
    {error === "Use your existing email sign-in for this account." && <p className="form-footer"><Link href="/admin-sign-in">{t("Administrator? Use admin sign-in")}</Link></p>}
    {emailEnabled && <form onSubmit={submit}>
      <p id="quick-email-help" className="sign-in-method-note">{t(signup ? "Check your inbox and spam folder. Keep this screen open." : "Use an email code to verify your account and sign in.")}</p>
      {(!guided || !sent) && <div className="field"><label htmlFor="quick-email">{t("Email address")}</label><input id="quick-email" readOnly={Boolean(signup)} type="email" autoComplete="email" aria-describedby="quick-email-help" required maxLength={254} disabled={busy} value={email} onChange={event => { setEmail(event.target.value); onEmailChange?.(event.target.value); setSent(false); setCode(""); setMessage("");setError("");setResendAt(0); }} /></div>}{guided && sent && <p className="form-note">{email}</p>}
      {sent && <div className="field"><label htmlFor="quick-code">{t("Six-digit email code")}</label><input ref={codeInput} id="quick-code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required disabled={busy} value={code} onChange={event => {
        const value = event.target.value.replace(/\D/g, "").slice(0, 6);
        setCode(value);
        if (value.length === 6) void verifyCode(value);
      }} /><small>{t("Enter the code here. Never share it in chat.")}</small></div>}
      {message && <p className="form-success" role="status">{t(message)}</p>}
      <div className={guided ? "auth-wizard-actions" : undefined}>{guided && sent && !signup && <button type="button" className="auth-wizard-back" disabled={busy} onClick={() => {setSent(false);setCode("");setMessage("");setError("");setResendAt(0);}}>← {t("Back")}</button>}<button className="button form-submit" disabled={busy}>{t(busy ? "Please wait…" : sent ? "Sign in with code" : "Email me a code")}</button></div>
      {sent && <button type="button" className="sign-in-resend" disabled={busy||remaining>0} onClick={() => { if (Date.now() < resendAt) return; void requestCode(); }}>{remaining>0?t("Send again in {seconds}s",{seconds:remaining}):t("Send a new code")}</button>}
    </form>}
    {emailFirst && googleOption}
    {signup && <p className="form-footer"><Link href={scoofoo?"/scoofoo/app":asap ? "/sign-in?asap=1" : "/sign-in"}>Use another sign-in method</Link></p>}
    {!guided && !rider && !registration && <p className="form-footer">{t("New here?")} <Link href={scoofoo?"/sign-up?school=1":asap ? "/sign-up?asap=1" : "/sign-up"}>{t("Create an account with email")}</Link></p>}
  </section>;
}
