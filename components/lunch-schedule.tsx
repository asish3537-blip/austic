"use client";

import {useState, useRef} from "react";
import {lunchDays, lunchWindow, selectedDays, timePair} from "../lib/lunch-schedule";
import {useUiLanguage} from "./ui-language";
import styles from "./role-picker.module.css";

type Props = {
  initial?: Record<string,string>;
  onEdit?: (fields: Record<string,string>) => void;
};

export function LunchSchedule({initial,onEdit}:Props) {
  const {locale,language,t} = useUiLanguage();
  const local = (en:string,hi:string,or:string) => language==="hi"?hi:language==="or"?or:en;
  const [days,setDays] = useState(()=>selectedDays(initial?.availableDays));
  const [start,setStart] = useState(()=>initial?.startTime ?? timePair(initial?.lunchWindow)[0]);
  const [end,setEnd] = useState(()=>initial?.endTime ?? timePair(initial?.lunchWindow)[1]);
  const panel = useRef<HTMLDetailsElement>(null);
  const labels = lunchDays.map((_,i)=>new Date(2024,0,1+i).toLocaleDateString(locale,{weekday:"long"}));
  const orderError = local("End time must be after start time.","समाप्ति का समय शुरू होने के बाद रखें।","ଶେଷ ସମୟ ଆରମ୍ଭ ସମୟ ପରେ ହେବା ଆବଶ୍ୟକ।");
  function update(next:string[], from=start, to=end) {
    setDays(next);
    setStart(from);
    setEnd(to);
    onEdit?.({availableDays:next.join(", "),lunchWindow:lunchWindow(from,to),startTime:from,endTime:to});
  }
  return <div className={styles.schedule}>
    <input type="hidden" name="availableDays" value={days.join(", ")}/>
    <input type="hidden" name="lunchWindow" value={lunchWindow(start,end)}/>
    <strong>{t("Available lunch days")}</strong>
    <details ref={panel}>
      <summary>{days.length===7?local("Every day","हर दिन","ପ୍ରତିଦିନ"):days.map(day=>labels[lunchDays.indexOf(day)]).join(", ") || local("Select days","दिन चुनें","ଦିନ ବାଛନ୍ତୁ")}</summary>
      <div className={styles.presets}>
        <button type="button" onClick={()=>update(lunchDays.slice(0,5))}>{labels[0]} – {labels[4]}</button>
        <button type="button" onClick={()=>update(lunchDays)}>{local("Every day","हर दिन","ପ୍ରତିଦିନ")}</button>
        <button type="button" onClick={()=>update([])}>{t("Clear")}</button>
      </div>
      <div className={styles.days}>
        {lunchDays.map((day,i)=><label key={day}>
          <input type="checkbox" checked={days.includes(day)} required={i===0&&!days.length}
            onInvalid={()=>{if(panel.current)panel.current.open=true;}}
            onChange={()=>update(lunchDays.filter(d=>d===day?!days.includes(d):days.includes(d)))}/>
          {labels[i]}
        </label>)}
      </div>
      <button className="button" type="button" disabled={!days.length} onClick={()=>{
        if(panel.current){panel.current.open=false;panel.current.querySelector("summary")?.focus();}
      }}>{t("Done")}</button>
    </details>
    <strong>{t("Lunch service window")}</strong>
    <div className={styles.times}>
      <label>{local("Start time","शुरू होने का समय","ଆରମ୍ଭ ସମୟ")}
        <input type="time" required value={start} onChange={e=>update(days,e.target.value,end)}/>
      </label>
      <label>{local("End time","समाप्ति का समय","ଶେଷ ସମୟ")}
        <input type="time" required value={end} ref={el=>{el?.setCustomValidity(start && end && end<=start ? orderError : "");}}
          onChange={e=>update(days,start,e.target.value)}/>
      </label>
    </div>
    {start&&end&&end<=start&&<small role="alert">{orderError}</small>}
  </div>;
}
