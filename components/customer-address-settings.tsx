"use client";

import { PostcodeCheck } from "@/components/postcode-check";
import { googleMapUrl } from "@/lib/google-maps";
import { deliveryPhone } from "@/lib/order-calling";
import { useEffect, useState, type FormEvent } from "react";
import { UiText } from "@/components/ui-language";
import { addressesEndpoint, loadSavedDeliveryAddresses, type SavedDeliveryAddress } from "./saved-delivery-address";

const inputs = [
  { key: "label", label: "Address label", autoComplete: "off" },
  { key: "recipientName", label: "Recipient name", autoComplete: "name" },
  { key: "phone", label: "Contact number", autoComplete: "tel" },
  { key: "addressLine1", label: "House number and street", autoComplete: "address-line1" },
  { key: "locality", label: "Neighbourhood", autoComplete: "address-level3" },
  { key: "city", label: "City", autoComplete: "address-level2" },
  { key: "pinCode", label: "Postal PIN code", autoComplete: "postal-code" },
] as const;
const empty = { label:"Home", recipientName: "", phone: "", addressLine1: "", addressLine2: null as string|null, locality: "", city: "", pinCode: "", latitude: null as number | null, longitude: null as number | null };

export function CustomerAddressSettings() {
  const [address, setAddress] = useState(empty);
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState("");
  const [saved, setSaved] = useState(false);
  const [freshPin, setFreshPin] = useState(false);
  const [addresses,setAddresses] = useState<SavedDeliveryAddress[]>([]);
  const [mapLink,setMapLink] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    void loadSavedDeliveryAddresses(controller.signal).then(setAddresses).catch(() => {});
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

  async function loadRecipientPin() {
    setBusy(true);setSaved(false);setMessage("");
    try {
      const response = await fetch("/api/customer/address/reverse",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({mapLink})});
      const pin = await response.json();
      if (!response.ok) throw Error(pin.error);
      setFreshPin(true);
      setAddress(current=>({...current,latitude:pin.latitude,longitude:pin.longitude,...(pin.cityLookupAvailable?{city:pin.city,locality:pin.locality,pinCode:pin.pinCode}:{})}));
      setMessage("Map pin found. Enter or confirm your city and postal PIN code before saving.");
    } catch (error) { setMessage(error instanceof SyntaxError ? "Could not load the map pin. Try again or use your location." : error instanceof Error ? error.message : "Could not load the map pin. Try again or use your location."); }
    finally { setBusy(false); }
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
      const [rows,details] = await Promise.all([loadSavedDeliveryAddresses(),fetch(addressesEndpoint+"?details=1",{cache:"no-store"}).then(result=>result.json())]);
      setAddresses(rows);
      if(details.details)setAddress(details.details);
      setFreshPin(false);
      setSaved(true);
      setMessage("Delivery address saved.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save the address.");
    } finally {
      setBusy(false);
    }
  }

  async function makeDefault(id:string) {
    setBusy(true);
    try {
      const result = await fetch(addressesEndpoint,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({id})});
      if (!result.ok) throw Error();
      const [savedAddresses, details] = await Promise.all([loadSavedDeliveryAddresses(),fetch(addressesEndpoint+"?details=1",{cache:"no-store"}).then(result=>result.json())]);
      setAddresses(savedAddresses);
      if (details.details) setAddress(details.details);
      setFreshPin(false);
      setSaved(true);
      setMessage("Default delivery address updated.");
    } catch { setMessage("Could not update the default address."); }
    finally { setBusy(false); }
  }

  const pinPreview = address.latitude !== null && address.longitude !== null
    ? googleMapUrl({latitude:address.latitude,longitude:address.longitude}) : null;
  return <>
  {!!addresses.length&&<div className="saved-address-list">
    <h3><UiText text="Saved delivery addresses"/></h3>
    {addresses.map(item=><div key={item.id}><strong>{item.label} · {item.recipientName}</strong><small>{item.addressLine1}, {item.locality}, {item.city} {item.pinCode}</small>{item.isDefault ? <b><UiText text="Default delivery address"/></b> : <button type="button" className="plain-button" disabled={busy} onClick={()=>void makeDefault(item.id)}><UiText text="Make default"/></button>}</div>)}
    <button type="button" className="button button-secondary" disabled={busy} onClick={()=>{setAddress({...empty,label:""});setMapLink("");setFreshPin(false);setSaved(false);setMessage("");}}><UiText text="Add another address"/></button>
  </div>}
  <form className="workspace-form" onSubmit={save}>
    <p><UiText text="Choose where you want your order delivered. Use device location to set the map pin and look up your area when available."/></p>
    <button type="button" className="button button-secondary" onClick={useLocation} disabled={busy}><UiText text="Use my location"/></button>
    <div className="checkout-address-picker">
      <label><UiText text="Recipient’s Google Maps pin link"/>
        <input type="text" inputMode="url" value={mapLink} maxLength={2048} disabled={busy}
          placeholder="https://maps.app.goo.gl/…"
          onChange={event=>setMapLink(event.target.value)}
          onKeyDown={event=>{if(event.key==="Enter"){event.preventDefault();if(!busy&&mapLink.trim())void loadRecipientPin();}}}/>
      </label>
      <button type="button" className="plain-button" disabled={busy||!mapLink.trim()} onClick={()=>void loadRecipientPin()}><UiText text="Use this pin"/></button>
    </div>
    <fieldset disabled={busy}>
      <legend><UiText text="Delivery address"/></legend>
      {inputs.map(field => <label key={field.key}>
        <UiText text={field.label}/>
        <input value={address[field.key]} onChange={event => {
          const value = event.target.value;
          setSaved(false);
          setAddress(current => ({
            ...current, [field.key]: value,
            ...(field.key === "addressLine1" ? {addressLine2:null} : {}),
            ...(!freshPin && field.key !== "recipientName" && field.key !== "phone" && field.key !== "label" ? { latitude: null, longitude: null } : {}),
          }));
        }} autoComplete={field.autoComplete} required inputMode={field.key === "pinCode" ? "numeric" : field.key === "phone" ? "tel" : "text"} pattern={field.key === "pinCode" ? "[1-9][0-9]{5}" : undefined} maxLength={field.key === "pinCode" ? 6 : undefined}/>
        {field.key === "phone" && <small><UiText text="Use the recipient’s number with their permission."/></small>}
      </label>)}
    </fieldset>
    <PostcodeCheck postcode={address.pinCode}/>
    <p><UiText text={address.latitude !== null ? "Map pin set." : "Use device location to add a map pin for checkout."}/></p>
    {pinPreview && <a className="plain-button" href={pinPreview} target="_blank" rel="noopener noreferrer"><UiText text="Check in Google Maps"/> ↗</a>}
    <button className="button" disabled={busy} type="submit"><UiText text="Save delivery address"/></button>
    {message && <p role="status"><UiText text={message}/></p>}
    {saved && <a href="/customer/dashboard"><UiText text="See kitchens near this address"/> →</a>}
  </form></>;
}
