"use client";

import { UiText, useUiLanguage } from "@/components/ui-language";
import { useRef, useState, type FormEvent } from "react";
import { afterSignIn } from "@/lib/kitchen-handoff";
import { ResendVerificationForm } from "@/components/auth-forms";
import Link from "next/link";
import { WizardProgress, WizardStep, invalidWizardField, useWizardFocus } from "./auth-wizard";

function Message({ children, success = false }: { children: React.ReactNode; success?: boolean }) {
  return <div className={success ? "form-success" : "form-alert"} role={success ? "status" : "alert"}>{children}</div>;
}

async function readResponse(response: Response) {
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Paustik could not complete that request.");
  return result;
}

export function PasswordSignInForm({ rider=false,kitchen, scoofoo = false, asap = false, guided = false, compact = false, initialIdentifier = "", onIdentifierChange }: { guided?: boolean; compact?: boolean; initialIdentifier?: string; onIdentifierChange?: (value:string)=>void; rider?:boolean; kitchen?: string; scoofoo?: boolean; asap?: boolean }) {
  const {t}=useUiLanguage();
  const [step, setStep] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);
  useWizardFocus(step, formRef);
  const [showPassword,setShowPassword]=useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (guided) {
      const invalid = invalidWizardField(form, step === 0 ? 0 : undefined);
      if (invalid) {
        const invalidStep = Number(invalid.closest<HTMLElement>("[data-wizard-step]")?.dataset.wizardStep ?? step);
        if (invalidStep !== step) setStep(invalidStep);
        else invalid.reportValidity();
        return;
      }
      if (step === 0) { setStep(1); setError(""); return; }
    }
    const data = new FormData(form);
    setBusy(true);
    setError("");
    try {
      const result = await readResponse(await fetch("/api/auth/login-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...(String(data.get("email")).includes("@") ? { email: data.get("email") } : { identifier: data.get("email") }), password: data.get("password") }),
      }));
      window.location.assign(afterSignIn(result.destination, kitchen, scoofoo, asap));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Paustik could not sign you in.");
      setBusy(false);
    }
  }

  if (guided) return <div className="auth-guided-flow">
    <h2><UiText text="Welcome back"/></h2>
    <WizardProgress steps={["Username or email", "Password"]} current={step}/>
    {kitchen && <p className="form-note"><UiText text="After customer sign-in, your selected kitchen will reopen."/></p>}
    {error && <Message><UiText text={error}/></Message>}
    <form ref={formRef} method="post" noValidate aria-busy={busy} onSubmit={submit}>
      <WizardStep index={0} current={step} title="Username or email"><div className="field full"><label htmlFor="password-login-email"><UiText text="Username or email"/></label><div className="auth-input-wrap"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m3 7 9 6 9-6"/></svg><input id="password-login-email" name="email" type="text" autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder={t("Username or email")} defaultValue={initialIdentifier} onChange={event=>onIdentifierChange?.(event.target.value)} required maxLength={254} /></div></div></WizardStep>
      <WizardStep index={1} current={step} title="Enter your password"><div className="field full"><label htmlFor="password-login-password"><UiText text="Password"/></label><div className="auth-input-wrap has-password-toggle"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg><input id="password-login-password" name="password" type={showPassword?"text":"password"} autoComplete="current-password" placeholder={t("Enter your password")} aria-describedby="password-login-hint" required minLength={8} maxLength={72} /><button type="button" className="auth-password-toggle" aria-controls="password-login-password" aria-pressed={showPassword} onClick={()=>setShowPassword(value=>!value)}><UiText text={showPassword?"Hide":"Show"}/></button></div><small id="password-login-hint"><UiText text="8+ characters with uppercase, lowercase and a number."/></small></div>
        <div className="auth-links"><Link className="text-link" href="/forgot-password"><UiText text="Forgot password?"/></Link></div>
      </WizardStep>
      <div className="auth-wizard-actions">
        {step > 0 && <button type="button" className="auth-wizard-back" disabled={busy} onClick={() => {setStep(0);setError("");}}>← <UiText text="Back"/></button>}
        <button className="button form-submit" type="submit" disabled={busy}><UiText text={busy ? "Signing in…" : step === 0 ? "Continue" : "Sign in"}/><span aria-hidden="true">→</span></button>
      </div>
    </form>
    {step === 1 && <details className="wizard-alternate"><summary><UiText text="Resend confirmation email"/></summary><ResendVerificationForm/></details>}
  </div>;

  return <div className="auth-signin-content">
    {!compact && <><span className="eyebrow"><UiText text="Email sign in"/></span><h2><UiText text="Welcome back"/></h2><p className="auth-signin-intro"><UiText text="Sign in to continue with your Paustik account."/></p>
    <p className="form-note"><UiText text="New to Paustik?"/>{" "}<Link className="text-link" href={rider?"/join/delivery":scoofoo?"/sign-up?school=1":asap ? "/sign-up?asap=1" : "/sign-up"}><UiText text="Create your account"/></Link></p></>}
    {kitchen && <p className="form-note"><UiText text="After customer sign-in, your selected kitchen will reopen."/></p>}

    {error && <Message><UiText text={error}/></Message>}
    <form method="post" aria-busy={busy} onSubmit={submit}>
      <div className="form-grid">
        <div className="field full"><label htmlFor="password-login-email"><UiText text="Username or email"/></label><div className="auth-input-wrap"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m3 7 9 6 9-6"/></svg><input id="password-login-email" name="email" type="text" autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder={t("Username or email")} defaultValue={initialIdentifier} onChange={event=>onIdentifierChange?.(event.target.value)} required maxLength={254} /></div></div>
        <div className="field full"><label htmlFor="password-login-password"><UiText text="Password"/></label><div className="auth-input-wrap has-password-toggle"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg><input id="password-login-password" name="password" type={showPassword?"text":"password"} autoComplete="current-password" placeholder={t("Enter your password")} aria-describedby="password-login-hint" required minLength={8} maxLength={72} /><button type="button" className="auth-password-toggle" aria-controls="password-login-password" aria-pressed={showPassword} onClick={()=>setShowPassword(value=>!value)}><UiText text={showPassword?"Hide":"Show"}/></button></div><small id="password-login-hint"><UiText text="8+ characters with uppercase, lowercase and a number."/></small></div>
      </div>
      <div className="auth-links"><Link className="text-link" href="/forgot-password"><UiText text="Forgot password?"/></Link></div>
      <button className="button form-submit" type="submit" disabled={busy}><UiText text={busy ? "Signing in…" : "Sign in"}/><span aria-hidden="true">→</span></button>
    </form>
    {!compact && <p className="form-footer"><Link href="/admin-sign-in"><UiText text="Admin sign in"/></Link></p>}
    {(!compact || error) && <details><summary><UiText text="Resend confirmation email"/></summary><ResendVerificationForm /></details>}

  </div>;
}

export function ForgotPasswordForm() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const result = await readResponse(await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: data.get("email") }),
      }));
      setSent(true);
      if (result.error) setError(result.error);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not request a password reset.");
    } finally {
      setBusy(false);
    }
  }

  return <>
    <span className="eyebrow"><UiText text="Account recovery"/></span><h2><UiText text="Reset your password"/></h2>
    <p className="auth-intro"><UiText text="Enter the email on your account. We’ll send a secure link that expires after one hour."/></p>
    {error && <Message><UiText text={error}/></Message>}
    {sent && <Message success><UiText text="If the account can receive email, a password reset link is on its way. Check spam too."/></Message>}
    <form method="post" onSubmit={submit}>
      <div className="form-grid"><div className="field full"><label htmlFor="forgot-email"><UiText text="Email address"/></label><input id="forgot-email" name="email" type="email" autoComplete="email" required maxLength={254} /></div></div>
      <button className="button form-submit" type="submit" disabled={busy}><UiText text={busy ? "Sending…" : "Email reset link"}/><span aria-hidden="true">→</span></button>
    </form>
    <p className="form-footer"><Link className="text-link" href="/password-sign-in"><UiText text="Back to password sign in"/></Link> · <Link className="text-link" href="/admin-sign-in"><UiText text="Admin sign in"/></Link></p>
  </>;
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [complete, setComplete] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const password = String(data.get("password") || "");
    const confirmation = String(data.get("confirmPassword") || "");
    if (password !== confirmation) {
      setError("The passwords don’t match.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await readResponse(await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      }));
      setComplete(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update your password.");
    } finally {
      setBusy(false);
    }
  }

  return <>
    <span className="eyebrow"><UiText text="Account recovery"/></span><h2><UiText text="Choose a new password"/></h2>
    <p className="auth-intro"><UiText text="Use at least 8 characters, including uppercase, lowercase and a number."/></p>
    {error && <Message><UiText text={error}/></Message>}
    {complete ? <Message success>Your password has been changed and other sessions have been signed out. <Link href="/password-sign-in">Sign in with your new password</Link> or <Link href="/admin-sign-in">open admin sign-in</Link>.</Message> : !token ? <Message><UiText text="This reset link is incomplete. Request a fresh link and try again."/></Message> : <form method="post" onSubmit={submit}>
      <div className="form-grid">
        <div className="field full"><label htmlFor="reset-password"><UiText text="New password"/></label><input id="reset-password" name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={72} /></div>
        <div className="field full"><label htmlFor="reset-password-confirm"><UiText text="Confirm password"/></label><input id="reset-password-confirm" name="confirmPassword" type="password" autoComplete="new-password" required minLength={8} maxLength={72} /></div>
      </div>
      <button className="button form-submit" type="submit" disabled={busy}><UiText text={busy ? "Saving…" : "Save new password"}/><span aria-hidden="true">→</span></button>
    </form>}
  </>;
}

export function AdminOwnerSetupForm({ localPreview = false }: { localPreview?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const result = await readResponse(await fetch(localPreview ? "/api/auth/local-admin" : "/api/auth/admin-bootstrap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          setupCode: data.get("setupCode"),
          name: data.get("name"),
          username: data.get("username"),
          email: data.get("email"),
          password: data.get("password"),
        }),
      }));
      window.location.assign(result.destination);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create the admin account.");
      setBusy(false);
    }
  }

  return <>
    <span className="eyebrow">{localPreview ? "Local test environment" : "First administrator setup"}</span><h2>{localPreview ? "Create a local test admin" : "Create the Paustik owner account"}</h2>
    {localPreview && <p className="form-note">This creates an administrator in the isolated local test database. Use at least eight password characters with uppercase, lowercase and a number.</p>}
    {!localPreview && <p className="auth-intro">Use the private owner setup code provided to you; it is not an SMS code or an authenticator code. This recovery creates your owner access and revokes other admin sessions. After creating the account, link Google Authenticator or Microsoft Authenticator from Admin security. The app then creates a new six-digit sign-in code every 30 seconds.</p>}
    {error && <Message><UiText text={error}/></Message>}
    <form method="post" onSubmit={submit}>
      <div className="form-grid">
        {!localPreview && <div className="field full"><label htmlFor="admin-setup-code">One-time setup code</label><input id="admin-setup-code" name="setupCode" type="password" autoComplete="one-time-code" required minLength={32} maxLength={128} /></div>}
        <div className="field"><label htmlFor="owner-name"><UiText text="Full name"/></label><input id="owner-name" name="name" autoComplete="name" required minLength={2} maxLength={100} /></div>
        <div className="field"><label htmlFor="owner-username">Admin username</label><input id="owner-username" name="username" autoComplete="username" required minLength={3} maxLength={32} pattern="[A-Za-z0-9._-]+" /></div>
        <div className="field full"><label htmlFor="owner-email">Admin email</label><input id="owner-email" name="email" type="email" autoComplete="email" required maxLength={254} /></div>
        <div className="field full"><label htmlFor="owner-password"><UiText text="New password"/></label><input id="owner-password" name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={72} /><small>At least 8 characters with uppercase, lowercase and a number.</small></div>
      </div>
      <button className="button form-submit" type="submit" disabled={busy}>{busy ? "Creating account…" : localPreview ? "Create test admin" : "Create owner account"}<span aria-hidden="true">→</span></button>
    </form>
    <p className="form-footer"><Link className="text-link" href="/admin-sign-in">Back to admin sign in</Link></p>
  </>;
}
