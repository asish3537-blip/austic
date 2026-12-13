import {RecipientPhotos} from "@/components/asap-photos";
import {AsapWordmark} from "@/components/asap-delivery-brand";
import {UiText} from "@/components/ui-language";

export const metadata={robots:{index:false,follow:false},referrer:"no-referrer"};
export default function Receive(){
  return <main className="dashboard-shell">
    <div className="asap-banner"><AsapWordmark/><h1><UiText text="Delivery photos"/></h1></div>
    <p><UiText text="Compare the parcel before giving the rider your receiving code."/></p>
    <RecipientPhotos/>
  </main>;
}
