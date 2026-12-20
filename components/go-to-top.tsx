"use client";

import {useEffect,useState} from "react";
import {UiText} from "./ui-language";

export function GoToTop() {
  const [visible,setVisible]=useState(false);
  useEffect(()=>{
    const update=()=>setVisible(window.scrollY > Math.max(300,window.innerHeight/2));
    const initial=window.setTimeout(update,0);
    window.addEventListener("scroll",update,{passive:true});
    window.addEventListener("resize",update);
    return ()=>{
      window.clearTimeout(initial);
      window.removeEventListener("scroll",update);
      window.removeEventListener("resize",update);
    };
  },[]);
  if(!visible)return null;
  return <button className="go-to-top" type="button" onClick={()=>{
    window.scrollTo({top:0,behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
  }}><span aria-hidden="true">↑</span> <UiText text="Go to the top"/></button>;
}
