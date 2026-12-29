import Link from "next/link";
import {PostcodeCheck} from "./postcode-check";
import {UiText} from "./ui-language";

export function KitchenAreaCheck({available,hasDeliveryPin,hasDeliverableKitchen,areaOperational,deliveryArea="",postalCode="",always=false}:{
  available:boolean;hasDeliveryPin:boolean;hasDeliverableKitchen:boolean;areaOperational?:boolean|null;deliveryArea?:string;postalCode?:string;always?:boolean;
}){
  const coverageUnavailable=areaOperational===false;
  if(!always&&(!available||(hasDeliveryPin&&hasDeliverableKitchen&&!coverageUnavailable)))return null;
  const title=always?"Check if Paustik operates in your area":!hasDeliveryPin?"Check if Paustik operates in your area":coverageUnavailable?"Delivery is not operational at this location yet":"No nearby meal menus available right now";
  const description=!available?"Delivery availability unavailable":!hasDeliveryPin&&(hasDeliverableKitchen||areaOperational===true)?"Delivery area available. Confirm your map pin at checkout.":!hasDeliveryPin?"Choose your postal PIN and map location in Settings to check nearby kitchens.":hasDeliverableKitchen?"Delivery available":coverageUnavailable?"Delivery is not operational at this location yet":"No nearby meal menus available right now";
  return <aside className="pk-area" id={always?"customer-area-check":undefined} tabIndex={always?-1:undefined} aria-label={always?"Check delivery location":undefined}>
    <div className="pk-area-summary"><strong><UiText text={title}/></strong>
    {always&&deliveryArea.trim()&&<p><UiText text="Delivery location"/> · <b>{deliveryArea}</b></p>}
    <p><UiText text={always?description:!hasDeliveryPin?description:"You can still explore menus and prices."}/></p>
    </div>
    <Link className="button button-small button-quiet location-check-action" href="/account/settings#delivery-address"><UiText text={!hasDeliveryPin&&(hasDeliverableKitchen||areaOperational===true)?"Confirm map pin":!hasDeliveryPin?"Check postcode & location":"Update delivery location"}/> →</Link>
    {(always||available&&(!hasDeliveryPin||coverageUnavailable))&&<PostcodeCheck key={postalCode} initialPostcode={postalCode} settingsHref="/account/settings#delivery-address"/>}
  </aside>;
}
