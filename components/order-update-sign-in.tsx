"use client";
import Link from "next/link";
import {useUiLanguage} from "@/components/ui-language";
import {safeOrderReturn} from "@/lib/notification-target";
export function OrderUpdateSignIn({path}:{path:string}){
 const {language}=useUiLanguage(),c=(en:string,hi:string,or:string)=>language==="hi"?hi:language==="or"?or:en;
 return <main className="public-info-page"><h1>{c("Your order update","आपके ऑर्डर की जानकारी","ଆପଣଙ୍କ ଅର୍ଡର ସୂଚନା")}</h1><p>{c("Sign in to see the latest status securely.","ताज़ा स्थिति सुरक्षित रूप से देखने के लिए साइन इन करें।","ସୁରକ୍ଷିତ ଭାବେ ସଦ୍ୟତମ ସ୍ଥିତି ଦେଖିବା ପାଇଁ ସାଇନ୍ ଇନ୍ କରନ୍ତୁ।")}</p><Link className="button" href="/sign-in" onClick={()=>{if(safeOrderReturn(path))try{sessionStorage.setItem("paustik-order-return",JSON.stringify({path,expiresAt:Date.now()+600000}));}catch{}}}>{c("Sign in to view order","ऑर्डर देखने के लिए साइन इन करें","ଅର୍ଡର ଦେଖିବା ପାଇଁ ସାଇନ୍ ଇନ୍ କରନ୍ତୁ")}</Link></main>;
}
