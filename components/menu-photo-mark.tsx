"use client";
import {useUiLanguage} from "./ui-language";
export function MenuPhotoMark({status="demo"}:{status?:"demo"|"verified"|"unverified"}){
 const {t,language}=useUiLanguage();
 const label=t(status==="demo"?"Illustrative photo":status==="verified"?"Verified photo":"Unverified photo");
 return <b className="pk-photo-mark" data-photo={status} role="img" aria-label={label} title={label}>
 {status==="verified"?"V":status==="demo"?(language==="hi"?"डेमो":language==="or"?"ଡେମୋ":"Demo"):"?"}</b>;
}
