"use client";
import {useState} from "react";
import {useUiLanguage} from "./ui-language";

export function ContactId({code}:{code?:string|null}){
 const {language}=useUiLanguage();
 const [notice,setNotice]=useState("");
 if(!code||!(/^[CMAS]\d{6}[A-Z]$/).test(code))return null;
 const word=(en:string,hi:string,or:string)=>language==="hi"?hi:language==="or"?or:en;
 const label=word("Contact ID","संपर्क आईडी","ଯୋଗାଯୋଗ ଆଇଡି");
 const copy=async()=>{
  try{await navigator.clipboard.writeText(code);setNotice(word("Copied","कॉपी हुआ","କପି ହେଲା"));}
  catch{setNotice(word("Select the ID to copy","कॉपी करने के लिए आईडी चुनें","କପି କରିବାକୁ ଆଇଡି ବାଛନ୍ତୁ"));}
 };
 const share=async()=>{
  if(!navigator.share)return copy();
  try{await navigator.share({text:"Paustik · "+label+" "+code});}
  catch(e){if(!(e instanceof Error&&e.name==="AbortError"))await copy();}
 };
 const rider=code.startsWith("S");
 const guidance=word("Share your rider ID with Mother Kitchens so they can add you as a favourite for priority delivery requests.","अपनी राइडर आईडी मदर किचन को दें ताकि वे आपको प्राथमिक डिलीवरी अनुरोधों के लिए पसंदीदा राइडर बना सकें।","ପ୍ରାଥମିକତା ଡେଲିଭରି ଅନୁରୋଧ ପାଇଁ ମଦର କିଚେନ୍ ସହ ଆପଣଙ୍କ ରାଇଡର ଆଇଡି ସେୟାର କରନ୍ତୁ।");
 return <div className="pk-contact-id">
  <div className="pk-contact-id-row">
   <span>{label} <b dir="ltr">{code}</b></span>
   <button type="button" onClick={copy} aria-label={word("Copy contact ID","संपर्क आईडी कॉपी करें","ଯୋଗାଯୋଗ ଆଇଡି କପି କରନ୍ତୁ")} title={word("Copy","कॉपी","କପି")}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg></button>
   <button type="button" onClick={share} aria-label={word("Share contact ID","संपर्क आईडी साझा करें","ଯୋଗାଯୋଗ ଆଇଡି ସେୟାର କରନ୍ତୁ")} title={word("Share","साझा करें","ସେୟାର")}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 10.5 6.8-4M8.6 13.5l6.8 4"/></svg></button>
  </div>
  {rider&&<small className="pk-contact-guidance">{guidance}</small>}
  {notice&&<small role="status">{notice}</small>}
 </div>;
}
