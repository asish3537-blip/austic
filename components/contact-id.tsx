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
 const button={minHeight:44,minWidth:44,padding:"0 8px",color:"inherit",font:"inherit",fontWeight:600,background:"transparent",border:0,cursor:"pointer"} as const;
 return <div style={{display:"flex",flexWrap:"wrap",alignItems:"center",columnGap:6,fontSize:"0.875rem",lineHeight:1.4}}>
  <span>{label} <b dir="ltr" style={{userSelect:"all",fontVariantNumeric:"tabular-nums",letterSpacing:".04em"}}>{code}</b></span>
  <button type="button" style={button} onClick={copy}>{word("Copy","कॉपी","କପି")}</button>
  <button type="button" style={button} onClick={share}>{word("Share","साझा करें","ସେୟାର")}</button>
  {notice&&<small role="status">{notice}</small>}
 </div>;
}
