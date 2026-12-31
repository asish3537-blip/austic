"use client";
import {useEffect,useState} from "react";
import {useUiLanguage} from "./ui-language";
import {isPaustikAndroidReferrer} from "@/lib/app-display-mode";

async function post(body:object){
 const res=await fetch("/api/rewards/invite",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
 if(!res.ok)throw Error(String(res.status));
 return res.json();
}
function useWords(){
 const {language}=useUiLanguage();
 return (en:string,hi:string,or:string)=>language==="hi"?hi:language==="or"?or:en;
}

export function ShareCoins(){
 const tr=useWords();
 const [code,setCode]=useState(""),[note,setNote]=useState(""),[busy,setBusy]=useState(false);
 async function share(){
  setBusy(true);setNote("");
  try{
   const invite=code||(await post({action:"share"})).code;
   setCode(invite);
   const url=location.origin+"/install?invite="+invite;
   const text=tr("Join Paustik and verify your account. Enter my code on your first app open for 500 welcome coins (₹5).","पौष्टिक से जुड़ें और खाता सत्यापित करें। पहली बार ऐप खोलने पर मेरा कोड डालें और 500 स्वागत कॉइन (₹5) पाएं।","ପୌଷ୍ଟିକରେ ଯୋଗ ଦେଇ ଖାତା ଯାଞ୍ଚ କରନ୍ତୁ। ପ୍ରଥମେ ଆପ୍ ଖୋଲି ମୋ କୋଡ୍ ଦିଅନ୍ତୁ ଓ 500 ସ୍ୱାଗତ କଏନ୍ (₹5) ପାଆନ୍ତୁ।")+" "+invite;
   if(navigator.share)await navigator.share({text,url});
   else {await navigator.clipboard.writeText(text+" "+url);setNote(tr("Invitation copied","निमंत्रण कॉपी किया","ନିମନ୍ତ୍ରଣ କପି ହେଲା"))}
  }catch(e){if(e instanceof Error&&e.name!=="AbortError")setNote(tr("Couldn’t share. Verify your account or copy the code below if available.","साझा नहीं हुआ। खाता सत्यापित करें या नीचे का कोड कॉपी करें।","ସେୟାର ହେଲା ନାହିଁ। ଖାତା ଯାଞ୍ଚ କରନ୍ତୁ ବା କୋଡ୍ କପି କରନ୍ତୁ।"))}
  finally{setBusy(false)}
 }
 return <div className="pk-invite"><strong>{tr("Invite a friend · 500 coins each","दोस्त को बुलाएँ · दोनों को 500 कॉइन","ବନ୍ଧୁଙ୍କୁ ଡାକନ୍ତୁ · ଦୁହିଁଙ୍କୁ 500 କଏନ୍")}</strong>
 <p>{tr("Your friend gets 500 welcome coins. You earn 500 when they verify a new account and use your code on first app open. Redeem for ₹5 in meal credit.","दोस्त के 500 स्वागत कॉइन शामिल हैं। नए खाते की पुष्टि और पहली बार ऐप में आपका कोड डालने पर आपको 500 कॉइन मिलेंगे। इन्हें ₹5 के भोजन क्रेडिट में बदलें।","ବନ୍ଧୁଙ୍କ 500 ସ୍ୱାଗତ କଏନ୍ ଏଥିରେ ସାମିଲ। ନୂଆ ଖାତା ଯାଞ୍ଚ ପରେ ପ୍ରଥମେ ଆପ୍ ଖୋଲି ଆପଣଙ୍କ କୋଡ୍ ଦେଲେ ଆପଣ 500 କଏନ୍ ପାଇବେ। ଏହାକୁ ₹5 ଭୋଜନ କ୍ରେଡିଟ୍ କରନ୍ତୁ।")}</p>
 {code&&<code>{code}</code>}<button type="button" disabled={busy} onClick={share}>{tr("Share invite","निमंत्रण भेजें","ନିମନ୍ତ୍ରଣ ପଠାନ୍ତୁ")} ↗</button><small role="status">{note}</small></div>;
}

export function FirstOpen({identity}:{identity?:string}){
 const tr=useWords();
 const [session,setSession]=useState(""),[code,setCode]=useState(""),[note,setNote]=useState(""),[busy,setBusy]=useState(false);
 useEffect(()=>{
  let active=true;
  const link=new URLSearchParams(location.search).get("invite")?.toUpperCase();
  try{
   if(link&&/^[A-F0-9]{10}$/.test(link))localStorage.setItem("pk-invite",link);
   const installed=matchMedia("(display-mode: standalone)").matches||isPaustikAndroidReferrer(document.referrer)||(navigator as Navigator&{standalone?:boolean}).standalone;
   if(installed)sessionStorage.setItem("pk-app-open","1");
   if(!identity||!sessionStorage.getItem("pk-app-open")||localStorage.getItem("pk-resolved-"+identity))return;
   const key="pk-first-"+identity,id=sessionStorage.getItem(key)||crypto.randomUUID();
   sessionStorage.setItem(key,id);
   void post({action:"open",session:id}).then(d=>{
    if(!active)return;
    if(!d.prompt){localStorage.setItem("pk-resolved-"+identity,"1");return}
    setSession(id);setCode(localStorage.getItem("pk-invite")||"");
   }).catch(()=>{});
  }catch{}
  return()=>{active=false};
 },[identity]);
 async function finish(value:string|null){
  setBusy(true);setNote("");
  try{
   const d=await post({action:"finish",session,code:value});
   setSession("");
   if(d.credited){setNote(tr("Invite applied. Your 500 welcome coins are in Rewards.","कोड लागू हुआ। 500 स्वागत कॉइन रिवॉर्ड में हैं।","କୋଡ୍ ଲାଗିଲା। 500 ସ୍ୱାଗତ କଏନ୍ ରିୱାର୍ଡରେ ଅଛି।"));window.dispatchEvent(new Event("paustik-wallet-updated"))}
   try{localStorage.removeItem("pk-invite");localStorage.setItem("pk-resolved-"+identity,"1")}catch{}
  }catch{setNote(tr("Check your code and try again.","कोड जाँचें और फिर प्रयास करें।","କୋଡ୍ ଯାଞ୍ଚ କରି ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ।"))}
  finally{setBusy(false)}
 }
 if(!session&&!note)return null;
 return <aside className="pk-invite pk-invite-open">{session&&<>
  <label>{tr("First app open · Have an invite code?","पहली बार ऐप खोला · निमंत्रण कोड है?","ପ୍ରଥମେ ଆପ୍ ଖୋଲିଛନ୍ତି · କୋଡ୍ ଅଛି କି?")}<input value={code} maxLength={10} autoComplete="off" onChange={e=>setCode(e.target.value.trim().toUpperCase())}/></label>
  <button type="button" disabled={busy||code.length!==10} onClick={()=>finish(code)}>{tr("Apply","लागू करें","ଲାଗୁ କରନ୍ତୁ")}</button>
  <button type="button" disabled={busy} onClick={()=>finish(null)}>{tr("Continue without code","बिना कोड के आगे बढ़ें","କୋଡ୍ ବିନା ଆଗକୁ ଯାଆନ୍ତୁ")}</button>
 </>}<span role="status">{note}</span>{!session&&<button type="button" onClick={()=>setNote("")}>{tr("Close","बंद करें","ବନ୍ଦ କରନ୍ତୁ")}</button>}</aside>
}
