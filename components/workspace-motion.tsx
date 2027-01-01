"use client";

import {useSyncExternalStore} from "react";
import {useUiLanguage} from "./ui-language";

const KEY="paustik-reduce-home-motion";
const EVENT="paustik:home-motion";
let preference=false;
function read(){
 try{preference=localStorage.getItem(KEY)==="1";}catch{/* use in-memory preference */}
 return preference;
}
function subscribe(update:()=>void){
 window.addEventListener("storage",update);
 window.addEventListener(EVENT,update);
 return()=>{window.removeEventListener("storage",update);window.removeEventListener(EVENT,update);};
}
function write(value:boolean){
 preference=value;
 try{localStorage.setItem(KEY,value?"1":"0");}catch{/* still works in this session */}
 window.dispatchEvent(new Event(EVENT));
}
const serverSnapshot=()=>false;
export function useReducedWorkspaceMotion(){
 return useSyncExternalStore(subscribe,read,serverSnapshot);
}
export function WorkspaceMotionPreference(){
 const reduced=useReducedWorkspaceMotion();
 const {language}=useUiLanguage();
 const w=(en:string,hi:string,or:string)=>language==="hi"?hi:language==="or"?or:en;
 return <section className="account-settings-card" id="home-motion">
  <h2>{w("Home animations","होम एनिमेशन","ହୋମ୍ ଆନିମେସନ୍")}</h2>
  <label className="pk-motion-preference"><input type="checkbox" checked={reduced} onChange={e=>write(e.target.checked)}/>{w("Use still images and manual slides","स्थिर चित्र और मैन्युअल स्लाइड इस्तेमाल करें","ସ୍ଥିର ଚିତ୍ର ଓ ମାନୁଆଲ୍ ସ୍ଲାଇଡ୍ ବ୍ୟବହାର କରନ୍ତୁ")}</label>
  <small>{w("Applies on this device. Your device’s reduced-motion setting is always respected.","इस डिवाइस पर लागू। डिवाइस की कम गति की सेटिंग हमेशा मानी जाती है।","ଏହି ଡିଭାଇସ୍ ପାଇଁ ଲାଗୁ। ଡିଭାଇସ୍‌ର କମ୍ ଗତି ସେଟିଂକୁ ସର୍ବଦା ମାନାଯାଏ।")}</small>
 </section>;
}
