"use client";

import {useEffect,useState} from "react";
import {UiText,useUiLanguage} from "./ui-language";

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

export function SavedDeliveryAddressPicker({value,onChange,name,showAddressSummary=false,allowPinCorrection=false,onPinBusy}:{value?:string;onChange?:(id:string)=>void;name?:string;showAddressSummary?:boolean;allowPinCorrection?:boolean;onPinBusy?:(busy:boolean)=>void}) {
  const { t } = useUiLanguage();
  const [addresses,setAddresses] = useState<SavedDeliveryAddress[]>([]);
  const [addressStatus,setAddressStatus] = useState<"loading"|"ready"|"error">("loading");
  const [revision,retry] = useState(0);
  const [pinBusy,setPinBusy]=useState(false),[pinError,setPinError]=useState("");
  useEffect(() => {
    const controller = new AbortController();
    const load = () => { void loadSavedDeliveryAddresses(controller.signal).then(rows=>{if(!controller.signal.aborted){setAddresses(rows);setAddressStatus("ready");}}).catch(() => {if(!controller.signal.aborted)setAddressStatus("error");}); };
    load();
    window.addEventListener("focus",load);
    return () => {controller.abort();window.removeEventListener("focus",load);};
  },[revision]);
  const defaultAddress = addresses.find(address => address.isDefault)??addresses[0];
  const selectedAddress=value?addresses.find(address=>address.id===value):defaultAddress;
  async function confirmCurrentLocation(){
    if(!selectedAddress||!onChange||pinBusy)return;
    if(!navigator.geolocation){setPinError("Location is not available on this device. Set your map pin in Settings.");return;}
    setPinBusy(true);onPinBusy?.(true);setPinError("");
    try{
      const position=await new Promise<GeolocationPosition>((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,reject,{enableHighAccuracy:true,timeout:15000,maximumAge:0}));
      if(!Number.isFinite(position.coords.accuracy)||position.coords.accuracy>100)throw Error("GPS accuracy is too low. Try again outdoors or set your map pin in Settings.");
      const response=await fetch(addressesEndpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({addressId:selectedAddress.id,latitude:position.coords.latitude,longitude:position.coords.longitude,consent:true,...(selectedAddress.pinned?{replacePin:true}:{})})});
      const result=await response.json();
      if(!response.ok||typeof result.addressId!=="string")throw Error("Could not save your map pin. Try again or set it in Settings.");
      setAddresses(await loadSavedDeliveryAddresses());onChange(result.addressId);
    }catch(error){setPinError(error instanceof Error?error.message:"Location permission or GPS unavailable. Set your map pin in Settings.");}
    finally{setPinBusy(false);onPinBusy?.(false);}
  }
  const addressName = (address: SavedDeliveryAddress) => [address.label, address.addressLine1, address.locality, address.city].filter(Boolean).join(" · ");
  return <div className="checkout-address-picker">
    {addressStatus==="loading"&&!addresses.length&&<p role="status"><UiText text="Loading saved addresses…"/></p>}
    {addressStatus==="error"&&<p role="alert"><UiText text="Saved addresses could not load."/> <button type="button" className="button button-quiet" onClick={()=>retry(n=>n+1)}><UiText text="Retry"/></button></p>}
    {addressStatus==="ready"&&!addresses.length&&<p role="status"><UiText text="Add your delivery address first."/></p>}
    {!!addresses.length && <label><UiText text="Deliver to"/> <select name={name} value={value} disabled={pinBusy} onChange={event=>onChange?.(event.target.value)}>
      <option value="">{defaultAddress ? `${addressName(defaultAddress)} · ${t("Default delivery address")}` : t("Default delivery address")}</option>
      {addresses.filter(address => address.id !== defaultAddress?.id || address.id === value).map(address => <option key={address.id} value={address.id}>{addressName(address)}</option>)}
    </select></label>}
    {showAddressSummary&&selectedAddress&&<small className="checkout-address-summary">{addressName(selectedAddress)}</small>}
    {selectedAddress&&!selectedAddress.pinned&&<p className="checkout-delivery-note" role="status"><UiText text="Your saved address needs a map pin before placing an order."/> <a href="/account/settings#delivery-address"><UiText text="Confirm map pin"/> →</a></p>}
    {selectedAddress&&(!selectedAddress.pinned||allowPinCorrection)&&onChange&&<div><button type="button" className="button button-small button-quiet" disabled={pinBusy} onClick={()=>void confirmCurrentLocation()}><UiText text={pinBusy?"Locating…":selectedAddress.pinned?"Update delivery pin":"Use my current location"}/></button><small className="checkout-address-summary"><UiText text="Only use your current location if you are at this delivery address."/></small>{pinError&&<p role="alert"><UiText text={pinError}/></p>}</div>}
    <a className="text-link" href="/account/settings#delivery-address"><UiText text="Manage saved addresses"/> →</a>
  </div>;
}
