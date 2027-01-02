"use client";
import {useUiLanguage} from "./ui-language";
export type MealLayout="list"|"grid";
export function MealLayoutToggle({view,onChange,iconsOnly=false,compact=false}:{view:MealLayout;onChange:(view:MealLayout)=>void;iconsOnly?:boolean;compact?:boolean}){
 const {language}=useUiLanguage();
 const labels=language==="hi"?["मेनू का लेआउट","सूची","ग्रिड"]:language==="or"?["ମେନୁ ବିନ୍ୟାସ","ତାଲିକା","ଗ୍ରିଡ୍"]:["Menu layout","List","Grid"];
 return <div className={"pk-meal-view"+(compact?" pk-meal-view-compact":iconsOnly?" pk-meal-view-icons":"")} role="group" aria-label={labels[0]}>{(["list","grid"] as const).map((value,i)=><button key={value} type="button" aria-pressed={view===value} aria-label={labels[i+1]} title={iconsOnly||compact?labels[i+1]:undefined} onClick={()=>onChange(value)}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">{value==="list"?<path d="M4 5h4v4H4zM4 15h4v4H4zM11 7h9M11 17h9"/>:<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/>}</svg>{!iconsOnly&&(compact?<span>{labels[i+1]}</span>:labels[i+1])}</button>)}</div>;
}
export function WeeklyMealPlanNote(){
 const {language}=useUiLanguage();
 return <p className="pk-weekly-meal-note">{language==="hi"?"साप्ताहिक भोजन योजना। सदस्यता पूरी करने के लिए कम से कम 3 दिन चुनें।":language==="or"?"ସାପ୍ତାହିକ ଭୋଜନ ଯୋଜନା। ସଦସ୍ୟତା ପୂରଣ ପାଇଁ ଅତି କମରେ ୩ ଦିନ ବାଛନ୍ତୁ।":"Weekly meal plan. Choose at least 3 days to complete your subscription."}</p>;
}
