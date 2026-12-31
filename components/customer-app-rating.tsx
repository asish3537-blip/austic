"use client";

import {useActionState, useState} from "react";
import {useUiLanguage} from "./ui-language";
import {sendAppFeedback} from "@/lib/send-app-feedback";

export function CustomerAppRating(){
 const {language}=useUiLanguage();
 const t=(en:string,hi:string,or:string)=>language==="hi"?hi:language==="or"?or:en;
 const [rating,setRating]=useState(0);
 const [note,setNote]=useState("");
 const [result,action,pending]=useActionState(sendAppFeedback,"");
 return <details className="pk-app-review">
  <summary><span aria-hidden="true">☆</span>{t("Share an app review","ऐप की समीक्षा करें","ଆପ୍‌ର ସମୀକ୍ଷା କରନ୍ତୁ")}</summary>
  {result==="saved"?<p role="status">{t("Thank you! Your review went privately to Paustik.","धन्यवाद! आपकी समीक्षा निजी रूप से Paustik को भेज दी गई।","ଧନ୍ୟବାଦ! ଆପଣଙ୍କ ସମୀକ୍ଷା ଗୋପନୀୟ ଭାବେ Paustikକୁ ପଠାଗଲା।")}</p>:
  <form action={action}>
   <input type="hidden" name="topic" value="App review"/>
   <fieldset>
    <legend>{t("How was your app experience?","ऐप का अनुभव कैसा रहा?","ଆପ୍ ବ୍ୟବହାର କରି କିପରି ଲାଗିଲା?")}</legend>
    <div className="pk-review-stars">{[1,2,3,4,5].map(n=><label key={n}>
     <input type="radio" name="rating" value={n} required checked={rating===n} onChange={()=>setRating(n)} aria-label={t(n+" out of 5","5 में से "+n,"5 ରୁ "+n)}/>
     <span aria-hidden="true">{rating>=n?"★":"☆"}</span>
    </label>)}</div>
   </fieldset>
   <label>{t("What worked well or could improve?","क्या अच्छा लगा या क्या बेहतर हो सकता है?","କ’ଣ ଭଲ ଲାଗିଲା ବା କ’ଣ ସୁଧାରିବା ଦରକାର?")}
    <textarea rows={3} name="note" required minLength={3} maxLength={600} value={note} onChange={e=>setNote(e.target.value)}/>
   </label>
   <small>{t("Only the Paustik team sees this. Leave out addresses, codes and payment details.","सिर्फ़ Paustik टीम इसे देखेगी। पता, कोड या भुगतान की जानकारी न लिखें।","କେବଳ Paustik ଟିମ୍ ଏହା ଦେଖିବ। ଠିକଣା, କୋଡ୍ ବା ଦେୟ ବିବରଣୀ ଲେଖନ୍ତୁ ନାହିଁ।")}</small>
   {result&&<p role="alert">{language==="en"?result:t("", "समीक्षा नहीं भेजी गई। कृपया थोड़ी देर बाद फिर प्रयास करें।","ସମୀକ୍ଷା ପଠାଯାଇ ପାରିଲା ନାହିଁ। ପରେ ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ।")}</p>}
   <button className="button" disabled={pending||!rating||note.trim().length<3}>{pending?t("Sending…","भेज रहे हैं…","ପଠାଯାଉଛି…"):t("Send review","समीक्षा भेजें","ସମୀକ୍ଷା ପଠାନ୍ତୁ")}</button>
  </form>}
 </details>;
}
