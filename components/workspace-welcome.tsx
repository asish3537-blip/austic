"use client";
import {useEffect,useState} from "react";
import {useOfferWords} from "./coupon-shelf";
export function CustomerWelcome(){
 const w=useOfferWords(),[show,setShow]=useState(false);
 useEffect(()=>{
 if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;
 try{
 if(sessionStorage.getItem("paustik.customer.welcome"))return;
 sessionStorage.setItem("paustik.customer.welcome","1");
 }catch{return}
 const frame=requestAnimationFrame(()=>setShow(true));
 const end=setTimeout(()=>setShow(false),1250);
 return ()=>{cancelAnimationFrame(frame);clearTimeout(end)};
 },[]);
 return show?<div aria-hidden="true" className="pk-welcome"><span/>{w("Welcome to Paustik","पौष्टिक में स्वागत है","ପୌଷ୍ଟିକକୁ ସ୍ୱାଗତ")}</div>:null;
}
