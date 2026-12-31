"use client";
import {useEffect,useState} from "react";
import {useUiLanguage} from "./ui-language";
import {HomeCarousel} from "./home-carousel";
import "@/lib/workspace-refinement-copy";
export type CouponCard={code:string;kind:string;value:number;cap:number;minimum:number;endsAt:string};
export function useOfferWords(){
 const {language}=useUiLanguage();
 return (en:string,hi:string,or:string)=>language==="hi"?hi:language==="or"?or:en;
}
export function useCouponTitle(){
 const w=useOfferWords();
 return (o:CouponCard)=>{
 const delivery=o.kind.startsWith("DELIVERY");
 const discount=o.kind==="PERCENT"||o.kind.startsWith("DELIVERY_")?o.value+"%": "₹"+Math.min(o.value,o.cap);
 return discount+" "+(delivery?w("off delivery","डिलीवरी पर छूट","ଡେଲିଭରି ଛାଡ଼"):w("off food","खाने पर छूट","ଖାଦ୍ୟରେ ଛାଡ଼"));
 };
}
export function AutomaticDeliveryVouchers(){
 const w=useOfferWords();
 return <div className="voucher-list" aria-label={w("Automatic delivery vouchers","स्वचालित डिलीवरी वाउचर","ସ୍ୱୟଂଚାଳିତ ଡେଲିଭରି ଭାଉଚର")}>
  <article><div><strong>{w("20% off delivery","डिलीवरी पर 20% छूट","ଡେଲିଭରିରେ 20% ଛାଡ଼")}</strong><small>{w("Food value above ₹300","भोजन मूल्य ₹300 से अधिक","ଭୋଜନ ମୂଲ୍ୟ ₹300 ରୁ ଅଧିକ")}</small></div><small>{w("Automatic","स्वचालित","ସ୍ୱୟଂଚାଳିତ")}</small></article>
  <article><div><strong>{w("50% off delivery","डिलीवरी पर 50% छूट","ଡେଲିଭରିରେ 50% ଛାଡ଼")}</strong><small>{w("Food value above ₹500","भोजन मूल्य ₹500 से अधिक","ଭୋଜନ ମୂଲ୍ୟ ₹500 ରୁ ଅଧିକ")}</small></div><small>{w("Automatic","स्वचालित","ସ୍ୱୟଂଚାଳିତ")}</small></article>
  <p>{w("Highest tier applies once. Plans use the total booked food value; no code required.","सबसे बड़ी छूट एक बार। प्लान के कुल भोजन मूल्य पर लागू; कोड आवश्यक नहीं।","ସର୍ବାଧିକ ଛାଡ଼ ଥରେ। ପ୍ଲାନ୍‌ର ମୋଟ ଭୋଜନ ମୂଲ୍ୟ ଅନୁସାରେ; କୋଡ୍ ଦରକାର ନାହିଁ।")}</p>
 </div>;
}
export function HomeCouponCodes({items}:{items:CouponCard[]|null}){
 const {t,locale}=useUiLanguage(),w=useOfferWords(),title=useCouponTitle();
 const [note,setNote]=useState("");
 if(!items?.length)return null;
 return <section className="pk-home-coupon-codes" aria-labelledby="home-coupon-codes-rail-title">
  <HomeCarousel id="home-coupon-codes-rail" title="Available coupon codes" count={items.length}>
    {items.map(o=><article className="pk-home-coupon" key={o.code}><div className="pk-home-coupon-copy"><strong>{o.code}</strong><span>{title(o)}</span><small>{o.minimum>0&&<>{w("Min. food","न्यूनतम भोजन","ସର୍ବନିମ୍ନ ଖାଦ୍ୟ")} ₹{o.minimum} · </>}{w("Up to","अधिकतम","ସର୍ବାଧିକ")} ₹{o.cap} · {w("Ends","समाप्ति","ଶେଷ")} {new Date(o.endsAt).toLocaleDateString(locale,{day:"numeric",month:"short",timeZone:"Asia/Kolkata"})}</small></div><button type="button" aria-label={w("Copy coupon code","कूपन कोड कॉपी करें","କୁପନ କୋଡ୍ କପି କରନ୍ତୁ")+" "+o.code} onClick={async()=>{try{await navigator.clipboard.writeText(o.code);setNote(o.code+" · "+w("Copied","कॉपी हुआ","କପି ହେଲା"));}catch{setNote(w("Select and copy the code","कोड चुनकर कॉपी करें","କୋଡ୍ ବାଛି କପି କରନ୍ତୁ")+" "+o.code);}}}><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg></button></article>)}
  </HomeCarousel>
  <small>{t("Check final eligibility at checkout.")}</small>{note&&<small role="status">{note}</small>}
 </section>;
}
export function CouponShelf({items}:{items:CouponCard[]|null}){
 const {locale}=useUiLanguage(),w=useOfferWords(),title=useCouponTitle();
 const [note,set]=useState("");
 if(!items)return <p role="status">{w("Couldn’t load offers. Try again later.","ऑफ़र अभी उपलब्ध नहीं हैं।","ଅଫର୍ ଲୋଡ୍ ହେଲା ନାହିଁ।")}</p>;
 if(!items.length)return <p>{w("No active codes for this account today.","आज इस खाते के लिए कोई कोड नहीं है।","ଆଜି ଏହି ଖାତା ପାଇଁ କୌଣସି କୋଡ୍ ନାହିଁ।")}</p>;
 return <div className="voucher-list">
 <p>{w("Use one code at checkout. Your bill confirms the saving.","चेकआउट पर एक कोड लगाएँ। बचत बिल में देखें।","ଚେକଆଉଟ୍‌ରେ ଗୋଟିଏ କୋଡ୍ ଲଗାନ୍ତୁ। ବିଲ୍‌ରେ ଛାଡ଼ ଦେଖନ୍ତୁ।")}</p>
 {items.map(o=><article key={o.code}><div><strong>{o.code}</strong><div>{title(o)}</div>
 <small>{w("Up to","अधिकतम","ସର୍ବାଧିକ")} ₹{o.cap}{o.minimum>0&&<> · {w("Min. food","न्यूनतम भोजन","ସର୍ବନିମ୍ନ ଖାଦ୍ୟ")} ₹{o.minimum}</>} · {w("Ends","समाप्ति","ଶେଷ")} {new Date(o.endsAt).toLocaleDateString(locale,{timeZone:"Asia/Kolkata",day:"numeric",month:"short",year:"numeric"})}</small></div>
 <button type="button" onClick={async()=>{try{await navigator.clipboard.writeText(o.code);set(o.code+" · "+w("Copied","कॉपी हुआ","କପି ହେଲା"))}catch{set(w("Select and copy the code","कोड चुनकर कॉपी करें","କୋଡ୍ ବାଛି କପି କରନ୍ତୁ")+" "+o.code)}}}>{w("Copy","कॉपी","କପି")}</button></article>)}
 <span role="status">{note}</span></div>
}
export function UnquotedOffers(){
 const [items,set]=useState<CouponCard[]|null|undefined>(undefined);
 const w=useOfferWords();
 useEffect(()=>{const c=new AbortController();
 fetch("/api/customer/offers",{cache:"no-store",signal:c.signal}).then(r=>r.ok?r.json():null).then(d=>{if(!c.signal.aborted)set(d?.offers??null)}).catch(()=>{if(!c.signal.aborted)set(null)});
 return ()=>c.abort()},[]);
 return items===undefined?<p>{w("Checking offers…","ऑफ़र खोज रहे हैं…","ଅଫର୍ ଖୋଜୁଛୁ…")}</p>:<CouponShelf items={items}/>;
}
