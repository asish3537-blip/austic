"use client";

import {useEffect,useState} from "react";
import {UiText} from "./ui-language";

export type SavedDeliveryAddress = {id:string;label:string;recipientName:string;addressLine1:string;locality:string;city:string;pinCode:string;isDefault:boolean;pinned:boolean};
export const addressesEndpoint = "/api/customer/address/location";

export function useAddressDeliveryAvailability(menuId?:string,addressId?:string,retry=0) {
  const key = menuId ? new URLSearchParams({menuId,...(addressId?{addressId}:{})}).toString() : "";
  const [availability,setAvailability] = useState<{key:string;available:boolean;message:string} | null>(null);
  useEffect(()=>{
    if (!key) return;
    const controller = new AbortController();
    async function refresh() {
      try {
        const response = await fetch(`/api/marketplace/delivery-availability?${key}`,{cache:"no-store",signal:controller.signal});
        const result = await response.json();
        if (!controller.signal.aborted) setAvailability({key,available:response.ok&&Boolean(result.available),message:result.message??result.error??"Could not check delivery availability."});
      } catch { if (!controller.signal.aborted) setAvailability({key,available:false,message:"Could not check delivery availability. Please refresh."}); }
    }
    void refresh();
    const timer = setInterval(()=>{if(!document.hidden)void refresh();},30_000);
    return ()=>{controller.abort();clearInterval(timer);};
  },[key,retry]);
  return availability?.key===key ? availability : null;
}
export async function loadSavedDeliveryAddresses(signal?:AbortSignal):Promise<SavedDeliveryAddress[]> {
  const response = await fetch(addressesEndpoint+"?list=1",{cache:"no-store",signal});
  if (!response.ok) throw Error("Saved addresses could not load.");
  return (await response.json()).addresses;
}

export function SavedDeliveryAddressPicker({value,onChange,name}:{value?:string;onChange?:(id:string)=>void;name?:string}) {
  const [addresses,setAddresses] = useState<SavedDeliveryAddress[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    const load = () => { void loadSavedDeliveryAddresses(controller.signal).then(setAddresses).catch(() => {}); };
    load();
    window.addEventListener("focus",load);
    return () => {controller.abort();window.removeEventListener("focus",load);};
  },[]);
  return <div className="checkout-address-picker">
    {!!addresses.length && <label><UiText text="Deliver to"/> <select name={name} value={value} onChange={event=>onChange?.(event.target.value)}>
      <option value=""><UiText text="Default delivery address"/></option>
      {addresses.map(address => <option key={address.id} value={address.id}>{address.label} · {address.recipientName} · {address.locality}, {address.city} {address.pinCode}</option>)}
    </select></label>}
    <a className="text-link" href="/account/settings#delivery-address"><UiText text="Manage saved addresses"/> →</a>
  </div>;
}
