"use client";
import {AppIcon} from "./app-icon";
import "@/lib/mother-demand-copy";
import {UiText,useUiLanguage} from "./ui-language";
import {demandTotal,type tomorrowDemand} from "@/lib/tomorrow-demand";

export type Demand=ReturnType<typeof tomorrowDemand>;
export function DemandStats({demand}:{demand:Demand}){
 const {language}=useUiLanguage();
 const word=(en:string,hi:string,or:string)=>language==="hi"?hi:language==="or"?or:en;
 return <div className="pk-demand-breakdown">
  <div><strong>{demand.paid}</strong><span>{word("Paid","भुगतान हुआ","ଦେୟ ହୋଇଛି")}</span></div>
  <div><strong>{demand.pending+demand.confirmedPortions}</strong><span>{word("Unpaid","भुगतान बाकी","ଦେୟ ବାକି")}</span></div>
  <div><strong>{demand.confirmedPortions}</strong><span>{word("Of unpaid: QR","बाकी में: QR","ବାକିରୁ: QR")}</span></div>
 </div>;
}
export function DemandDishes({demand}:{demand:Demand}){
 const {t}=useUiLanguage();
 const dishes=new Map<string,{slot:string;name:string;paid:number;pending:number;pod:number}>();
 for(const d of demand.meals)dishes.set(JSON.stringify([d.slot,d.name]),{...d,pod:0});
 for(const d of demand.onDelivery){
  const key=JSON.stringify([d.slot,d.name]);
  const row=dishes.get(key)??{slot:d.slot,name:d.name,paid:0,pending:0,pod:0};
  row.pod=d.portions;dishes.set(key,row);
 }
 return dishes.size?<div className="pk-demand-dishes">{[...dishes.values()].sort((a,b)=>a.slot.localeCompare(b.slot)||a.name.localeCompare(b.name)).map(d=><div key={JSON.stringify([d.slot,d.name])}><span><strong>{d.name}</strong><small>{d.slot} IST · {t("Paid portions")} {d.paid} · {t("Unpaid portions")} {d.pending}{d.pod>0&&<> · {t("Pay later")} {d.pod}</>}</small></span><b>{d.paid+d.pending+d.pod}</b></div>)}</div>:null;
}
export function MotherDemand({demand,date,onReview}:{demand:Demand;date:string;onReview:()=>void}){
 const {language,locale}=useUiLanguage();
 const word=(en:string,hi:string,or:string)=>language==="hi"?hi:language==="or"?or:en;
 const label=new Intl.DateTimeFormat(locale,{weekday:"short",day:"numeric",month:"short",timeZone:"UTC"}).format(new Date(date+"T00:00:00Z"));
 return <section className="dashboard-card pk-demand-card pk-tomorrow-card" id="tomorrow-demand">
 <div className="pk-demand-heading"><span><AppIcon name="calendar"/><span><strong><UiText text="Tomorrow’s meal demand"/></strong><small>{label} · IST</small></span></span><div><strong>{demandTotal(demand)}</strong><small>{word("Total portions","कुल थालियाँ","ମୋଟ ଥାଳି")}</small></div></div>
 <DemandStats demand={demand}/>
 <p className="pk-demand-ready"><strong>{demand.paid+demand.confirmedPortions}</strong> {word("paid or confirmed for pay on delivery","भुगतान हुआ या डिलीवरी पर भुगतान पक्का","ଦେୟ ହୋଇଛି ବା ଡେଲିଭରିରେ ଦେୟ ନିଶ୍ଚିତ")}</p>
 {demand.pending>0&&<p className="pk-demand-note"><UiText text="Unpaid meals are for planning only. Wait for payment before cooking."/></p>}
 {demandTotal(demand)>0&&<details><summary><UiText text="Dishes by delivery time"/></summary><DemandDishes demand={demand}/></details>}
 <a className="button" href="#upcoming-orders" onClick={onReview}>{word("Review upcoming orders","आगामी ऑर्डर देखें","ଆଗାମୀ ଅର୍ଡର ଦେଖନ୍ତୁ")} →</a>
 </section>;
}
