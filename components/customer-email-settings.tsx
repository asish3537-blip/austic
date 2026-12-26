"use client";

import { useState } from "react";
import { UiText } from "@/components/ui-language";

export function CustomerEmailSettings({ initial }: { initial: { orders: boolean; offers: boolean } }) {
  const [settings, setSettings] = useState(initial);
  const [saved,setSaved]=useState(initial);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [failed, setFailed] = useState(false);
  return (
    <section id="email-preferences" className="account-settings-card">
      <h2><UiText text="Email preferences"/></h2>
      <p><UiText text="Offers are optional. Change your choices in your profile anytime."/></p>
      <form className="workspace-form" onSubmit={async event => {
        event.preventDefault();
        setSaving(true);
        setFailed(false);
        setNotice("");
        try {
          const response = await fetch("/api/notifications?emailPreferences=1", {
            method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({orders:settings.orders, ...(saved.offers===settings.offers?{}:{offers:settings.offers})}),
          });
          if (!response.ok) throw new Error();
          setSaved(settings);setNotice("Email preferences saved.");
        } catch {
          setFailed(true);
          setNotice("Could not save email preferences. Try again.");
        } finally {
          setSaving(false);
        }
      }}>
        <label><span><input type="checkbox" checked={settings.orders} disabled={saving}
          onChange={event => setSettings({ ...settings, orders: event.target.checked })}/> <UiText text="Email me purchase and delivery updates"/></span></label>
        <label><span><input type="checkbox" checked={settings.offers} disabled={saving}
          onChange={event => setSettings({ ...settings, offers: event.target.checked })}/> <UiText text="Email me Paustik offers"/></span></label>
        <button type="submit" className="button button-small" disabled={saving}><UiText text="Save email preferences"/></button>
        {notice && <p role={failed ? "alert" : "status"}><UiText text={notice}/></p>}
      </form>
    </section>
  );
}
