"use client";
import {useState} from "react";
import Link from "next/link";
import {useUiLanguage} from "@/components/ui-language";
const steps=[
 ["Choose a Mother Kitchen, compare portions and review the bill before ordering.","ମଦର କିଚେନ ବାଛନ୍ତୁ। ଅର୍ଡର ପୂର୍ବରୁ ପରିମାଣ ଓ ବିଲ୍ ଦେଖନ୍ତୁ।","किचन चुनें और ऑर्डर से पहले मात्रा और बिल देखें।","/browse"],
 ["Publish portions and pickup time. Pack the meal before marking it ready.","ପରିମାଣ ଓ ପିକଅପ୍ ସମୟ ଦିଅନ୍ତୁ। ଖାଦ୍ୟ ପ୍ୟାକ୍ କରିବା ପରେ ପ୍ରସ୍ତୁତ ବୋଲି ଜଣାନ୍ତୁ।","मात्रा और पिकअप समय दर्ज करें। पैक करने के बाद ही तैयार चिह्नित करें।","/mother-guide"],
 ["Review the route, accept the job and verify pickup and delivery at each handover.","ରାସ୍ତା ଦେଖି କାମ ଗ୍ରହଣ କରନ୍ତୁ। ପିକଅପ୍ ଓ ଡେଲିଭରି ସମୟରେ ହସ୍ତାନ୍ତର ଯାଞ୍ଚ କରନ୍ତୁ।","रास्ता देखकर काम स्वीकार करें। पिकअप और डिलीवरी के समय पुष्टि करें।","/delivery-guide"]
];
export function QuickTour(){
 const {language}=useUiLanguage();
 const [lang,choose]=useState(language==="or"?1:language==="hi"?2:0);
 const [role,select]=useState(0);
 const labels=[["Customer","Paustik Mother Kitchen","ASAP Delivery"],["ଗ୍ରାହକ","ପୌଷ୍ଟିକ ମଦର କିଚେନ","ASAP ଡେଲିଭରି"],["ग्राहक","पौष्टिक मदर किचन","ASAP डिलीवरी"]];
 return <section className="help-film">
  <div><h2>{["How Paustik works","ପୌଷ୍ଟିକ କିପରି କାମ କରେ","पौष्टिक कैसे काम करता है"][lang]}</h2>
  <select aria-label="Guide language" value={lang} onChange={e=>choose(Number(e.target.value))}><option value="0">English</option><option value="1">ଓଡ଼ିଆ</option><option value="2">हिन्दी</option></select></div>
  <video playsInline controls muted preload="metadata" aria-label="Illustrative silent tour of Paustik meals and delivery" src="/assets/paustik-guide.mp4#t=0.1"/>
  <div>{labels[lang].map((name,i)=><button type="button" key={i} aria-pressed={role===i} onClick={()=>select(i)}>{name}</button>)}</div>
  <p lang={["en","or","hi"][lang]}>{steps[role][lang]}</p>
  <Link href={steps[role][3]}>{labels[lang][role]} →</Link>
 </section>
}