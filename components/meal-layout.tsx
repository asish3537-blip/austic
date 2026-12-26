"use client";
import {useState} from "react";
import {useUiLanguage} from "./ui-language";
export function MealLayout(){
 const [list,setList]=useState(false);
 const {language}=useUiLanguage();
 const names=language==="hi"?["ग्रिड","सूची"]:language==="or"?["ଗ୍ରିଡ୍","ତାଲିକା"]:["Grid","List"];
 return <div className="meal-view" role="group" aria-label={names.join(" / ")} data-list={list}>
  {names.map((label,i)=><button key={label} type="button" aria-pressed={list===Boolean(i)} onClick={()=>setList(Boolean(i))}>{label}</button>)}
 </div>;
}
