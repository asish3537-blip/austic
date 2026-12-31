"use client";
import {useUiLanguage} from "./ui-language";

export function KitchenSetupHints({select}:{select?:(value:string)=>void}){
 const {language}=useUiLanguage();
 const tr=(en:string,hi:string,or:string)=>language==="hi"?hi:language==="or"?or:en;
 const examples=[tr("Odia home cooking","ओड़िया घर का खाना","ଓଡ଼ିଆ ଘର ରନ୍ଧା"),tr("Vegetarian thalis","शाकाहारी थाली","ନିରାମିଷ ଥାଳି"),tr("Breakfast & snacks","नाश्ता और स्नैक्स","ଜଳଖିଆ ଓ ସ୍ନାକ୍ସ")];
 return <div className="pk-kitchen-help">
 <p>{tr("Pick a name customers will recognise, like Mina’s Kitchen. Start with the number of meals you can comfortably cook in one day.","मीना की रसोई जैसा याद रहने वाला नाम चुनें। उतने ही भोजन लिखें जितने आप एक दिन में आसानी से बना सकती हैं।","ମୀନାଙ୍କ ରୋଷେଇ ଭଳି ସହଜ ନାମ ବାଛନ୍ତୁ। ଦିନକୁ ଯେତିକି ଭୋଜନ ସହଜରେ ରାନ୍ଧିପାରିବେ ସେତିକି ଲେଖନ୍ତୁ।")}</p>
 <strong>{tr("Tap to add a specialty or write your own","खासियत चुनें या खुद लिखें","ବିଶେଷତା ବାଛନ୍ତୁ ବା ନିଜେ ଲେଖନ୍ତୁ")}</strong>
 <div>{examples.map(item=><button key={item} type="button" onClick={e=>{
  const field=e.currentTarget.form?.elements.namedItem("cuisine");
  if(!(field instanceof HTMLInputElement))return;
  const current=field.value.trim();
  const next=current?current+", "+item:item;
  if(!current.split(/,\s*/).includes(item)&&next.length<=80){
   if(select)select(next);else field.value=next;
  }
  field.focus();
 }}>{item}</button>)}</div>
 </div>;
}
