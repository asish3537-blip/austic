"use client";
import {useState} from "react";
import Link from "next/link";
import {useUiLanguage} from "./ui-language";
import content from "@/lib/user-guide-content.json";
import screenshots from "@/lib/user-guide-screens.json";
type Lang="en"|"or";
const words={
 en:{title:"User guide",choose:"Choose your role",language:"Guide language",join:"Register",open:"Open workspace",pdf:"Download PDF",sample:"Illustrated steps use sample app screens. Red outlines show where to tap. Screen labels may vary with language and app version.",back:"Switch role",section:"Open section"},
 or:{title:"ବ୍ୟବହାରକାରୀ ମାର୍ଗଦର୍ଶିକା",choose:"ନିଜ ଭୂମିକା ବାଛନ୍ତୁ",language:"ମାର୍ଗଦର୍ଶିକାର ଭାଷା",join:"ପଞ୍ଜୀକରଣ",open:"କାର୍ଯ୍ୟସ୍ଥଳ ଖୋଲନ୍ତୁ",pdf:"PDF ଡାଉନଲୋଡ୍",sample:"ଚିତ୍ରରେ ଆପ୍‌ର ନମୁନା ସ୍କ୍ରିନ୍ ଅଛି। ଲାଲ ସୀମା କେଉଁଠି ଟ୍ୟାପ୍ କରିବେ ଦେଖାଏ। ଭାଷା ଓ ଆପ୍ ସଂସ୍କରଣ ଅନୁସାରେ ସ୍କ୍ରିନ୍ ବଦଳିପାରେ।",back:"ଭୂମିକା ବଦଳାନ୍ତୁ",section:"ବିଭାଗ ଖୋଲନ୍ତୁ"}
};
export function UserGuide(){
 const {language}=useUiLanguage();
 const [override,setOverride]=useState<Lang|null>(null), [role,setRole]=useState("mother");
 const lang=override??(language==="or"?"or":"en"), w=words[lang], group=content.find(g=>g.key===role)??content[0];
 const available=new Set<string>(screenshots);
 return <main className="dashboard-shell paustik-user-guide" lang={lang}>
  <header className="dashboard-card guide-header"><Link href="/account/workspaces">← {w.back}</Link><h1>{w.title}</h1><label>{w.language}<select value={lang} onChange={e=>setOverride(e.target.value as Lang)}><option value="en">English</option><option value="or">ଓଡ଼ିଆ</option></select></label>
  <nav aria-label={w.choose} className="guide-role-picker">{content.map(g=><button key={g.key} type="button" aria-pressed={role===g.key} onClick={()=>setRole(g.key)}>{g.title[lang]}</button>)}</nav>
  <p>{w.sample}</p></header>
  <section className="dashboard-card guide-steps"><h2>{group.title[lang]}</h2><div className="guide-links"><Link className="button button-quiet" href={group.join}>{w.join}</Link><Link className="button" href={group.workspace}>{w.open}</Link><a className="button button-quiet" href={group.pdfs[lang]} download>{w.pdf}</a></div>
  <ol>{group.steps.map((step,index)=><li key={index}><div><h3>{step[lang].title}</h3><p>{step[lang].body}</p><Link className="guide-section-link" href={step.href}>{w.section} →</Link></div>{[step.screen,...step.extraScreens].some(s=>available.has(s))&&<figure>{[step.screen,...step.extraScreens].filter(s=>available.has(s)).map(s=><img key={s} src={"/user-guide/"+s+".png"} alt={step[lang].title} loading="lazy"/>)}</figure>}</li>)}</ol></section>
 </main>;
}
