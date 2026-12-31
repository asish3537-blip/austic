"use client";
import Image from "next/image";
import {useState} from "react";
import {useUiLanguage} from "./ui-language";
export function KitchenGuide({inHelp=false}:{inHelp?:boolean}){
 const {language}=useUiLanguage();
 const [step,go]=useState(0);
 const tr=(en:string,hi:string,or:string)=>language==="hi"?hi:language==="or"?or:en;
 const steps=[
  tr("In Your menu, choose Add a meal. For an existing dish, choose Reuse dish and pick a new date.","आपका मेन्यू में भोजन जोड़ें चुनें। पुराने व्यंजन के लिए पुराना व्यंजन चुनकर नई तारीख दें।","ଆପଣଙ୍କ ମେନୁରୁ ଖାଦ୍ୟ ଯୋଡ଼ନ୍ତୁ। ପୁରୁଣା ବ୍ୟଞ୍ଜନ ପାଇଁ ନୂଆ ତାରିଖ ବାଛନ୍ତୁ।"),
  tr("Choose breakfast, lunch or dinner. Type the dish name or tap a suggestion. Check the description, category and price per serving.","नाश्ता, दोपहर या रात का खाना चुनें। नाम लिखें या सुझाव चुनें। विवरण, श्रेणी और प्रति थाली कीमत जाँचें।","ଜଳଖିଆ, ମଧ୍ୟାହ୍ନ କିମ୍ବା ରାତି ଭୋଜନ ବାଛନ୍ତୁ। ନାମ ଲେଖନ୍ତୁ ବା ପରାମର୍ଶ ବାଛନ୍ତୁ। ବିବରଣୀ, ବର୍ଗ ଓ ପ୍ରତି ଥାଳି ଦର ଯାଞ୍ଚ କରନ୍ତୁ।"),
  tr("Set servings, date and delivery time in IST. Select the one-day option for single orders only. Tap Publish meal once.","थालियाँ, तारीख और डिलीवरी समय तय करें। केवल एक दिन के ऑर्डर के लिए एक दिन का विकल्प चुनें। भोजन प्रकाशित करें एक बार दबाएँ।","ଥାଳି ସଂଖ୍ୟା, ତାରିଖ ଓ ଡେଲିଭରି ସମୟ ଦିଅନ୍ତୁ। ଏକକ ଅର୍ଡର ପାଇଁ ଦିନିକିଆ ବିକଳ୍ପ ବାଛନ୍ତୁ। ଥରେ ପ୍ରକାଶ କରନ୍ତୁ।"),
  tr("Check the confirmation, then open Scheduled meals to edit. If you see Save draft, check kitchen approval, pickup pin and order availability first.","पुष्टि देखें और बदलाव के लिए निर्धारित भोजन खोलें। ड्राफ्ट दिखे तो रसोई की मंज़ूरी, पिकअप पिन और ऑर्डर लेने की स्थिति जाँचें।","ପ୍ରକାଶ ନିଶ୍ଚିତ କରି ନିର୍ଦ୍ଧାରିତ ଭୋଜନ ଖୋଲନ୍ତୁ। ଡ୍ରାଫ୍ଟ ଦେଖାଗଲେ ରୋଷେଇ ଘରର ଅନୁମୋଦନ, ପିକଅପ୍ ପିନ୍ ଓ ଅର୍ଡର ସ୍ଥିତି ଯାଞ୍ଚ କରନ୍ତୁ।")
 ];
 return <details className="pk-dish-guide" id={inHelp?"pk-help-menu":"pk-menu-guide"}>
 <summary>{tr("How to publish a meal","भोजन कैसे प्रकाशित करें","ଖାଦ୍ୟ କିପରି ପ୍ରକାଶ କରିବେ")}</summary>
 <p aria-live="polite"><strong>{step+1} / 4</strong> · {steps[step]}</p>
 <Image src={`/assets/kitchen-step-${step+1}.jpg`} width={340} height={340} unoptimized alt={tr("Example screen","उदाहरण स्क्रीन","ଉଦାହରଣ ସ୍କ୍ରିନ୍")+" "+(step+1)}/>
 <div>{step>0&&<button type="button" onClick={()=>go(step-1)}>← {tr("Back","पीछे","ପଛକୁ")}</button>}
 {step<3?<button type="button" onClick={()=>go(step+1)}>{tr("Next","आगे","ଆଗକୁ")} →</button>:<button type="button" onClick={e=>{e.currentTarget.closest("details")?.removeAttribute("open");go(0)}}>{tr("Done","हो गया","ସରିଲା")} ✓</button>}</div></details>
}
