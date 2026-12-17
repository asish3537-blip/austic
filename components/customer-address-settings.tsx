"use client";

import { deliveryPhone } from "@/lib/order-calling";
import { useEffect, useState, type FormEvent } from "react";
import { UiText } from "@/components/ui-language";

const inputs = [
  { key: "recipientName", label: "Recipient name", autoComplete: "name" },
  { key: "phone", label: "Contact number", autoComplete: "tel" },
  { key: "addressLine1", label: "House number and street", autoComplete: "address-line1" },
  { key: "locality", label: "Neighbourhood", autoComplete: "address-level3" },
  { key: "city", label: "City", autoComplete: "address-level2" },
  { key: "pinCode", label: "Postal PIN code", autoComplete: "postal-code" },
] as const;
const empty = { recipientName: "", phone: "", addressLine1: "", locality: "", city: "", pinCode: "", latitude: null as number | null, longitude: null as number | null };

export function CustomerAddressSettings() {
  const [address, setAddress] = useState(empty);
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState("");
  const [saved, setSaved] = useState(false);
  const [freshPin, setFreshPin] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/customer/address/location?details=1", { cache: "no-store", signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error("Your delivery address could not load.");
        const data = await response.json();
        if (data.details) setAddress(data.details);
      })
      .catch(error => { if (!controller.signal.aborted) setMessage(error.message); })
      .finally(() => { if (!controller.signal.aborted) setBusy(false); });
    return () => controller.abort();
  }, []);

  function useLocation() {
    setSaved(false);
    if (!navigator.geolocation) {
      setMessage("Location is unavailable in this browser.");
      return;
    }
    setBusy(true);
    setMessage("Waiting for your device location…");
    navigator.geolocation.getCurrentPosition(async position => {
      setFreshPin(true);
      const point = { latitude: Number(position.coords.latitude.toFixed(7)), longitude: Number(position.coords.longitude.toFixed(7)) };
      try {
        const result = await fetch("/api/customer/address/reverse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(point) });
        const place = await result.json();
        if (result.ok && place.cityLookupAvailable) {
          setAddress(current => ({ ...current, ...point, city: place.city, locality: place.locality, pinCode: place.pinCode }));
          setMessage("Map pin and city found. Review the address before saving.");
          return;
        }
      } catch { /* The map pin still works with manually entered address details. */ }
      finally { setBusy(false); }
      setAddress(current => ({ ...current, ...point }));
      setMessage("Map pin found. Enter or confirm your city and postal PIN code before saving.");
    }, () => {
      setBusy(false);
      setMessage("Your device location was unavailable. You can enter your address manually.");
    }, { enableHighAccuracy: true, timeout: 12000 });
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!deliveryPhone(address.phone)) {
      setSaved(false);
      setMessage("Add a valid delivery phone number before checkout.");
      return;
    }
    setBusy(true);
    setMessage("");
    setSaved(false);
    try {
      const result = await fetch("/api/customer/address/location", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(address) });
      const data = await result.json();
      if (!result.ok) throw new Error(data.error || "Could not save the address.");
      setSaved(true);
      setMessage("Delivery address saved.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save the address.");
    } finally {
      setBusy(false);
    }
  }

  return <form className="workspace-form" onSubmit={save}>
    <p><UiText text="Choose where you want your order delivered. Use device location to set the map pin and look up your area when available."/></p>
    <button type="button" className="button button-secondary" onClick={useLocation} disabled={busy}><UiText text="Use my location"/></button>
    <fieldset disabled={busy}>
      <legend><UiText text="Delivery address"/></legend>
      {inputs.map(field => <label key={field.key}>
        <UiText text={field.label}/>
        <input value={address[field.key]} onChange={event => {
          const value = event.target.value;
          setSaved(false);
          setAddress(current => ({
            ...current, [field.key]: value,
            ...(!freshPin && field.key !== "recipientName" && field.key !== "phone" ? { latitude: null, longitude: null } : {}),
          }));
        }} autoComplete={field.autoComplete} required inputMode={field.key === "pinCode" ? "numeric" : field.key === "phone" ? "tel" : "text"} pattern={field.key === "pinCode" ? "[1-9][0-9]{5}" : undefined} maxLength={field.key === "pinCode" ? 6 : undefined}/>
        {field.key === "phone" && <small><UiText text="Use a number the kitchen and rider can call for delivery."/></small>}
      </label>)}
    </fieldset>
    <p><UiText text={address.latitude !== null ? "Map pin set." : "Use device location to add a map pin for checkout."}/></p>
    <button className="button" disabled={busy} type="submit"><UiText text="Save delivery address"/></button>
    {message && <p role="status"><UiText text={message}/></p>}
    {saved && <a href="/customer/dashboard"><UiText text="See kitchens near this address"/> →</a>}
  </form>;
}
