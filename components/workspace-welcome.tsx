"use client";
import {useEffect,useState} from "react";
import {BrandWordmark} from "./brand-wordmark";
import {AsapWordmark} from "./asap-delivery-brand";
import {useOfferWords} from "./coupon-shelf";
export function CustomerWelcome(){
 const w=useOfferWords(),[show,setShow]=useState(false);
 useEffect(()=>{
 if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;
 try{
 if(sessionStorage.getItem("paustik.customer.welcome.v2"))return;
 sessionStorage.setItem("paustik.customer.welcome.v2","1");
 }catch{return}
 const frame=requestAnimationFrame(()=>setShow(true));
 const end=setTimeout(()=>setShow(false),1850);
 return ()=>{cancelAnimationFrame(frame);clearTimeout(end)};
 },[]);
 return show?<div aria-hidden="true" className="pk-welcome">
  <div className="pk-greeting">
   <span className="pk-hello">{w("Welcome to","स्वागत है","ସ୍ୱାଗତ")}</span>
   <BrandWordmark width={220} height={106} priority/>
   <p>{w("A little closer to home.","घर का स्वाद, आपके पास।","ଘରର ସ୍ୱାଦ, ଆପଣଙ୍କ ପାଖରେ।")}</p>
   <div className="pk-brand-pair">
    <div><BrandWordmark width={108} height={52} priority/><b>Kitchen</b></div>
    <i aria-hidden="true">→</i>
    <div><AsapWordmark/><b>Delivery</b></div>
   </div>
   <div className="pk-load-line"/>
  </div>
 </div>:null;
}
