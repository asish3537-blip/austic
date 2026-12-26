"use client";

import { UiText } from "@/components/ui-language";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { EasySignIn } from "./easy-sign-in";
import { afterSignIn } from "@/lib/kitchen-handoff";
import Link from "next/link";
import { WizardProgress, WizardStep, invalidWizardField, useWizardFocus } from "./auth-wizard";

type Role = "CUSTOMER" | "MOTHER" | "DELIVERY_AGENT";
type VerificationChannel = "sms" | "whatsapp";

function Alert({ children, success = false }: { children: React.ReactNode; success?: boolean }) {
  return <div className={success ? "form-success" : "form-alert"} role={success ? "status" : "alert"}>{children}</div>;
}

function VerificationChannelPicker({ value, onChange, idPrefix, channels, disabled = false }: { value: VerificationChannel; onChange: (channel: VerificationChannel) => void; idPrefix: string; channels: VerificationChannel[]; disabled?: boolean }) {
  return <fieldset className="verification-channel" disabled={disabled}>
    <legend><UiText text={"Send code using"}/></legend>
    {channels.map((channel) => <label key={channel} className="verification-channel-option">
      <input type="radio" name={`${idPrefix}-channel`} value={channel} checked={value === channel} onChange={() => onChange(channel)} />
      <span><UiText text={channel === "sms" ? "SMS" : "WhatsApp"}/></span>
    </label>)}
  </fieldset>;
}

function useSmsOtpAutofill(enabled: boolean, onCode: (code: string) => void) {
  useEffect(() => {
    if (!enabled || !window.isSecureContext || !("OTPCredential" in window)) return;
    const controller = new AbortController();
    void navigator.credentials.get({
      otp: { transport: ["sms"] },
      signal: controller.signal,
    } as CredentialRequestOptions).then((credential) => {
      const code = (credential as (Credential & { code?: unknown }) | null)?.code;
      if (typeof code === "string" && /^\d{6}$/.test(code)) onCode(code);
    }).catch(() => {
      // Unsupported formats, dismissed prompts, and navigation are normal fallbacks.
    });
    return () => controller.abort();
  }, [enabled, onCode]);
}

export function SignInForm({ kitchen, asap = false, channels = [] }: { kitchen?: string; asap?: boolean; channels?: VerificationChannel[] }) {
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [phone, setPhone] = useState("");
  const [channel, setChannel] = useState<VerificationChannel>(channels.includes("whatsapp") ? "whatsapp" : channels[0] || "whatsapp");
  const [codeSent, setCodeSent] = useState(false);
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");
  const [developmentCode, setDevelopmentCode] = useState("");
  const submittingCode = useRef(false);

  async function requestCode() {
    setSending(true); setError(""); setMessage(""); setDevelopmentCode(""); setCodeSent(false); setCode("");
    try {
      const response = await fetch("/api/auth/otp/request", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, purpose: "login", channel }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not send a sign-in code.");
      setCodeSent(true); setMessage(result.message || "If your number has an account, a sign-in code has been sent."); setDevelopmentCode(result.developmentCode || "");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not send a sign-in code. Please try again.");
    } finally { setSending(false); }
  }

  const submitCode = useCallback(async (phoneValue: string, codeValue: string) => {
    if (!codeSent || submittingCode.current) return;
    submittingCode.current = true;
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ phone: phoneValue, otp: codeValue, channel }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not sign in.");
      window.location.assign(afterSignIn(result.destination, kitchen, false, asap));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not sign in. Please try again."); setBusy(false); submittingCode.current = false;
    }
  }, [channel, codeSent, kitchen, asap]);
  const handleCodeChange = useCallback((next: string) => {
    const cleanCode = next.replace(/\D/g, "").slice(0, 6);
    setCode(cleanCode);
    if (codeSent && cleanCode.length === 6) void submitCode(phone, cleanCode);
  }, [codeSent, phone, submitCode]);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || sending) return;
    if (!codeSent) { void requestCode(); return; }
    void submitCode(phone, code);
  }
  useSmsOtpAutofill(codeSent && channel === "sms", handleCodeChange);
  return <div className="auth-guided-flow">
    <h2><UiText text="Sign in to Paustik"/></h2>
    <WizardProgress steps={["Mobile", "Verify"]} current={codeSent ? 1 : 0}/>
    {kitchen && <p className="form-note"><UiText text="Sign in as a customer to continue with the kitchen you selected."/></p>}
    {error && <Alert><UiText text={error}/></Alert>}
    <form method="post" aria-busy={busy || sending} onSubmit={submit}>
      {!codeSent ? <>
        <h3 className="auth-step-heading"><UiText text="Enter your mobile number"/></h3>
        <div className="form-grid">
          <div className="field full"><label htmlFor="signin-phone"><UiText text="Phone number"/></label><input id="signin-phone" name="phone" type="tel" autoComplete="tel" disabled={sending || busy} placeholder="+91 98765 43210" value={phone} onChange={event => setPhone(event.target.value)} required minLength={7} maxLength={24}/><small><UiText text="Indian numbers can use 10 digits or include +91."/></small></div>
          {channels.length > 0 && <div className="field full"><VerificationChannelPicker value={channel} onChange={setChannel} idPrefix="signin" channels={channels} disabled={sending || busy}/></div>}
        </div>
      </> : <>
        <h3 className="auth-step-heading"><UiText text="Enter your verification code"/></h3>
        <p className="form-note"><UiText text="Phone number"/>: {phone}</p>
        <div className="field"><label htmlFor="signin-otp"><UiText text="6-digit verification code"/></label><input id="signin-otp" name="otp" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={code} disabled={busy || sending} onChange={event => handleCodeChange(event.target.value)}/></div>
        {message && <Alert success><UiText text={message}/>{developmentCode && <><br/><strong><UiText text="Paustik preview code:"/> {developmentCode}</strong></>}</Alert>}
        <button type="button" className="auth-wizard-text" disabled={busy || sending} onClick={() => void requestCode()}><UiText text="Send again"/></button>
      </>}
      {channels.length === 0 && <Alert><UiText text="Mobile codes are not connected yet. Use Google or email sign-in, or contact Paustik to finish setup."/></Alert>}
      <div className="auth-wizard-actions">
        {codeSent && <button type="button" className="auth-wizard-back" disabled={busy || sending} onClick={() => {setCodeSent(false);setCode("");setMessage("");setDevelopmentCode("");setError("");}}>← <UiText text="Back"/></button>}
        <button className="button form-submit" type="submit" disabled={busy || sending || channels.length === 0 || (codeSent && code.length !== 6)}><UiText text={busy ? "Signing in…" : sending ? "Sending…" : codeSent ? "Sign in" : "Send code"}/><span aria-hidden="true">→</span></button>
      </div>
    </form>
  </div>;
}

export function ResendVerificationForm({ initialEmail = "" }: { initialEmail?: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [verificationUrl, setVerificationUrl] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true); setError(""); setMessage(""); setVerificationUrl("");
    try {
      const response = await fetch("/api/auth/resend-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: data.get("email") }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not send a verification link.");
      setMessage(result.message || "If the account is eligible, a verification email is on its way.");
      setVerificationUrl(result.verificationUrl || "");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not send a verification link. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return <form method="post" className="resend-verification" onSubmit={submit}>
    <div className="field"><label htmlFor="resend-verification-email"><UiText text={"Need another verification link?"}/></label><input id="resend-verification-email" name="email" type="email" autoComplete="email" defaultValue={initialEmail} maxLength={254} required /></div>
    {error && <Alert><UiText text={error}/></Alert>}{message && <Alert success><UiText text={message}/>{verificationUrl && <><br /><Link href={verificationUrl}><UiText text={"Open local verification link"}/></Link></>}</Alert>}
    <button className="plain-button" type="submit" disabled={busy}><UiText text={busy ? "Sending…" : "Resend verification email"}/></button>
  </form>;
}

export function SignUpForm({ initialRole = "CUSTOMER", channels = [], asap = false, scoofoo = false, googleEnabled = false }: { scoofoo?: boolean; initialRole?: Role; asap?: boolean; channels?: VerificationChannel[]; googleEnabled?: boolean }) {
  const role = initialRole;
  const [manual,setManual]=useState(false);
  const steps = role === "MOTHER" ? ["Personal", "Kitchen", "Schedule", "Address", "Verify"] :
    role === "DELIVERY_AGENT" ? ["Personal", "Vehicle", "Address", "Verify"] : ["Personal", "Address", "Verify"];
  const addressStep = steps.length - 2;
  const lastStep = steps.length - 1;
  const signInHref = role === "DELIVERY_AGENT" ? "/sign-in?rider=1" : scoofoo ? "/scoofoo/app" : asap ? "/sign-in?asap=1" : "/sign-in";
  const formRef = useRef<HTMLFormElement>(null);
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [signupPhone, setSignupPhone] = useState("");
  const [channel, setChannel] = useState<VerificationChannel>(channels.includes("whatsapp") ? "whatsapp" : channels[0] || "sms");
  const [usePhoneCode, setUsePhoneCode] = useState(channels.length > 0);
  const [codeSent, setCodeSent] = useState(false);
  const [code, setCode] = useState("");
  const [success, setSuccess] = useState<{ message: string; email: string; emailSent: boolean; inlineCode: boolean; verificationUrl?: string } | null>(null);
  useWizardFocus(step, formRef);

  async function requestSignupCode() {
    setSending(true); setError(""); setCode(""); setCodeSent(false);
    try {
      const response = await fetch("/api/auth/otp/request", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: signupPhone, purpose: "signup", channel, role }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not send a sign-up code.");
      setCodeSent(true); setSuccess(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not send a sign-up code. Please try again.");
    } finally { setSending(false); }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || sending) return;
    const form = event.currentTarget;
    const invalid = invalidWizardField(form, step === lastStep ? undefined : step);
    if (invalid) {
      const invalidStep = Number(invalid.closest<HTMLElement>("[data-wizard-step]")?.dataset.wizardStep ?? step);
      if (invalidStep !== step) { setStep(invalidStep); setError("Please complete the required details."); }
      else invalid.reportValidity();
      return;
    }
    if (step < lastStep) { setError(""); setStep(step + 1); return; }
    setBusy(true); setError(""); setSuccess(null);
    const data = new FormData(form);
    try {
      const payload = Object.fromEntries(data.entries());
      if (usePhoneCode) {
        if (!codeSent || code.length !== 6) throw new Error("Verify your mobile number before creating the account.");
        payload.channel = channel;
        payload.otp = code;
      }
      const response = await fetch("/api/auth/register", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, role, verificationMode: "code" }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not create your account.");
      if (result.destination) { window.location.assign(afterSignIn(result.destination, undefined, scoofoo, asap)); return; }
      setSuccess({
        message: result.message || "Your account is saved. Confirm your email, then sign in.",
        email: String(result.email || data.get("email") || ""),
        emailSent: Boolean(result.emailSent), inlineCode: result.verificationMode === "code",
        verificationUrl: result.verificationUrl,
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create your account. Please try again.");
    } finally { setBusy(false); }
  }

  useSmsOtpAutofill(step === lastStep && codeSent && channel === "sms", setCode);
  if (success?.inlineCode) return <EasySignIn registration googleEnabled={false} emailEnabled asap={asap} scoofoo={scoofoo} signup={success} guided />;
  if (success) return <>
    <h2><UiText text="Verify your email"/></h2>
    <Alert success><UiText text={success.message}/>{success.verificationUrl && <><br/><Link href={success.verificationUrl}><UiText text="Verify this development email"/></Link></>}</Alert>
    {!success.verificationUrl && <><p className="form-note"><UiText text="Check your inbox and spam folder at"/> <strong>{success.email}</strong>. <UiText text="If no email arrives, request another link below."/></p><ResendVerificationForm initialEmail={success.email}/></>}
    <p className="form-footer"><Link href={signInHref}><UiText text="Sign in after confirming your email"/></Link></p>
  </>;
  if(role==="CUSTOMER" && googleEnabled && !manual) return <div className="auth-guided-flow">
    <h2><UiText text="Create your account"/></h2>
    <EasySignIn compact guided googleEnabled emailEnabled={false} registration asap={asap} scoofoo={scoofoo}/>
    <button type="button" className="entry-method" onClick={()=>setManual(true)}><UiText text="Create account with email"/></button>
    <p className="auth-wizard-footer"><Link href={signInHref}><UiText text="Sign in"/></Link></p>
  </div>;
  return <div className="auth-guided-flow">
    <h2><UiText text={role === "MOTHER" ? "Join Paustik Kitchen" : role === "DELIVERY_AGENT" ? "Join ASAP Delivery" : "Create your account"}/></h2>
    {googleEnabled && step===0 && <button type="button" className="entry-method" onClick={()=>setManual(false)}><UiText text="Continue with Google"/></button>}
    <WizardProgress steps={steps} current={step}/>
    {error && <Alert><UiText text={error}/></Alert>}
    <form ref={formRef} className="auth-wizard-form" method="post" noValidate onSubmit={submit}>
      <WizardStep index={0} current={step} title="Personal information">
        <div className="form-grid">
          <div className="field full"><label htmlFor="signup-name"><UiText text="Full name"/></label><input id="signup-name" name="name" autoComplete="name" placeholder="e.g. Sunita Devi" required minLength={2} maxLength={100}/></div>
          <div className="field"><label htmlFor="signup-phone"><UiText text="Phone number"/></label><input id="signup-phone" name="phone" type="tel" autoComplete="tel" placeholder="+91 98765 43210" value={signupPhone} disabled={sending || busy} onChange={event => { setSignupPhone(event.target.value); setCodeSent(false); setCode(""); }} required minLength={7} maxLength={24}/></div>
          <div className="field"><label htmlFor="signup-email"><UiText text="Email"/></label><input id="signup-email" name="email" type="email" autoComplete="email" placeholder="you@example.com" required maxLength={254}/></div>
        </div>
        <p className="form-note"><UiText text="We use your number for your account and deliveries. This does not sign you up for marketing."/></p>
      </WizardStep>
      {role === "MOTHER" && <>
        <WizardStep index={1} current={step} title="Kitchen and cuisine">
          <div className="form-grid">
            <div className="field full"><label htmlFor="signup-kitchen"><UiText text="Kitchen name"/></label><input id="signup-kitchen" name="kitchenName" required minLength={2} maxLength={120}/></div>
            <div className="field full"><label htmlFor="signup-cuisine"><UiText text="Cooking specialties"/></label><input id="signup-cuisine" name="cuisine" placeholder="e.g. Odia home cooking, vegetarian thalis" required minLength={2} maxLength={80}/></div>
            <div className="field full"><label htmlFor="signup-capacity"><UiText text="Meals you can prepare per day"/></label><input id="signup-capacity" name="capacityPerDay" type="number" min={1} max={300} required/></div>
          </div>
        </WizardStep>
        <WizardStep index={2} current={step} title="Your lunch schedule">
          <div className="form-grid">
            <div className="field full"><label htmlFor="signup-days"><UiText text="Available lunch days"/></label><input id="signup-days" name="availableDays" placeholder="Monday, Tuesday, Wednesday" required minLength={2} maxLength={120}/><small><UiText text="Separate days with commas."/></small></div>
            <div className="field full"><label htmlFor="signup-lunch-window"><UiText text="Lunch service window"/></label><input id="signup-lunch-window" name="lunchWindow" placeholder="11:30 AM to 2:00 PM" required minLength={3} maxLength={80}/></div>
          </div>
        </WizardStep>
      </>}
      {role === "DELIVERY_AGENT" && <WizardStep index={1} current={step} title="Delivery vehicle">
        <div className="form-grid"><div className="field full"><label htmlFor="signup-vehicle"><UiText text="Vehicle type"/></label><select id="signup-vehicle" name="vehicleType" required defaultValue=""><option value="" disabled><UiText text="Select vehicle"/></option>{["Bicycle","Scooter","Motorcycle","Car","Other"].map(vehicle => <option key={vehicle} value={vehicle}><UiText text={vehicle}/></option>)}</select></div></div>
        <p className="form-note"><UiText text="After approval, set your pickup area and go online for delivery jobs."/></p>
      </WizardStep>}
      <WizardStep index={addressStep} current={step} title={role === "MOTHER" ? "Kitchen address" : role === "DELIVERY_AGENT" ? "Your service address" : "Delivery address"}>
        <div className="form-grid">
          <div className="field full"><label htmlFor="signup-address"><UiText text="Street address"/></label><input id="signup-address" name="addressLine1" autoComplete="street-address" required minLength={3} maxLength={160}/></div>
          <div className="field full"><label htmlFor="signup-locality"><UiText text="Locality / neighbourhood"/></label><input id="signup-locality" name="locality" required minLength={2} maxLength={100}/></div>
          <div className="field"><label htmlFor="signup-city"><UiText text="City"/></label><input id="signup-city" name="city" autoComplete="address-level2" required minLength={2} maxLength={100}/></div>
          <div className="field"><label htmlFor="signup-pin"><UiText text="PIN code"/></label><input id="signup-pin" name="pinCode" autoComplete="postal-code" inputMode="numeric" required minLength={4} maxLength={12}/></div>
        </div>
      </WizardStep>
      <WizardStep index={lastStep} current={step} title="Secure your account">
        {channels.length > 0 && <button type="button" className="auth-wizard-text" disabled={sending || busy} onClick={() => { setUsePhoneCode(!usePhoneCode); setCodeSent(false); setCode(""); setError(""); }}><UiText text={usePhoneCode ? "Use email and password" : "Use a mobile code"}/></button>}
        {usePhoneCode ? <div className="field full">
          <label><UiText text="Verify this mobile number"/> · {signupPhone}</label>
          {channels.length > 1 && <VerificationChannelPicker value={channel} onChange={next => { setChannel(next); setCodeSent(false); setCode(""); }} idPrefix="signup" channels={channels} disabled={sending || busy}/>}
          <div className="phone-otp-row"><button className="otp-request-button" type="button" onClick={() => void requestSignupCode()} disabled={sending || busy || signupPhone.trim().length < 7}><UiText text={sending ? "Sending…" : codeSent ? "Send again" : "Send code"}/></button>{codeSent && <input aria-label="6-digit mobile verification code" name="otp" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={code} onChange={event => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))} required/>}</div>
          <small><UiText text={channel === "whatsapp" ? "A WhatsApp code will be sent. Enter it here to verify your mobile number." : "An SMS code will be sent. Enter it here to verify your mobile number."}/></small>
        </div> : <><div className="field"><label htmlFor="signup-username"><UiText text="Username (optional)"/></label><input id="signup-username" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} minLength={3} maxLength={32} pattern="[A-Za-z0-9][A-Za-z0-9._\-]{2,31}" placeholder="your.username" aria-describedby="signup-username-help"/><small id="signup-username-help"><UiText text="Use 3–32 letters, numbers, dots, underscores or hyphens."/></small></div><div className="field"><label htmlFor="signup-password"><UiText text="Password"/></label><input id="signup-password" name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={72} aria-describedby="signup-password-help"/><small id="signup-password-help"><UiText text="8+ characters with uppercase, lowercase and a number."/></small></div></>}
        {role !== "CUSTOMER" && <p className="form-note"><UiText text="Your application will be reviewed after email confirmation."/>{role === "MOTHER" && <> <UiText text="Upload your FSSAI certificate in your kitchen workspace for review."/></>}</p>}
        {role === "CUSTOMER" && <details className="signup-email-options" open><summary><UiText text="Email preferences"/></summary>
          <label><input type="checkbox" name="orderEmails" defaultChecked/><span><UiText text="Email me purchase and delivery updates"/></span></label>
          <label><input type="checkbox" name="offerEmails" defaultChecked/><span><UiText text="Email me Paustik offers"/></span></label>
          <small><UiText text="Offers are optional. Change your choices in your profile anytime."/></small>
        </details>}
        <p className="form-note"><Link href="/privacy" target="_blank" rel="noopener noreferrer"><UiText text="Privacy notice"/> ↗</Link></p>
      </WizardStep>
      <div className="auth-wizard-actions">
        {step > 0 && <button type="button" className="auth-wizard-back" disabled={busy || sending} onClick={() => { setError(""); setStep(step - 1); }}>← <UiText text="Back"/></button>}
        <button className="button form-submit" type="submit" disabled={busy || sending || (step === lastStep && usePhoneCode && (!codeSent || code.length !== 6))}><UiText text={busy ? "Creating account…" : step < lastStep ? "Continue" : role === "CUSTOMER" ? "Create account" : "Submit application"}/><span aria-hidden="true">→</span></button>
      </div>
    </form>
    <p className="auth-wizard-footer"><UiText text="Already registered?"/> <Link href={signInHref}><UiText text="Sign in"/></Link></p>
  </div>;
}
