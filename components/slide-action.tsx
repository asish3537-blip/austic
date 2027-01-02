"use client";

import { useRef, useState, type PointerEvent } from "react";
import { UiText, useUiLanguage } from "./ui-language";

export function SlideAction({ label, onConfirm, disabled = false, reverse = false }: {
  label:string; onConfirm:()=>void; disabled?:boolean; reverse?:boolean;
}) {
  const { t, language } = useUiLanguage();
  const track = useRef<HTMLDivElement>(null);
  const drag = useRef<{id:number;x:number;travel:number} | null>(null);
  const suppressClick = useRef(false);
  const [offset,setOffset] = useState(0);
  const [sliding,setSliding] = useState(false);
  const [confirming,setConfirming] = useState(false);
  const direction = reverse ? -1 : 1;

  function begin(event:PointerEvent<HTMLButtonElement>) {
    if (disabled || !event.isPrimary || event.button !== 0 || !track.current) return;
    const thumb = event.currentTarget;
    const containerWidth = track.current.clientWidth;
    const inset = reverse ? containerWidth - thumb.offsetLeft - thumb.offsetWidth : thumb.offsetLeft;
    const travel = containerWidth - thumb.offsetWidth - 2 * inset;
    if (travel < 36) return;
    drag.current = {id:event.pointerId,x:event.clientX,travel};
    suppressClick.current = false;
    setSliding(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function move(event:PointerEvent<HTMLButtonElement>) {
    const start = drag.current;
    if (start?.id !== event.pointerId) return;
    const distance = (event.clientX - start.x) * direction;
    if (Math.abs(distance) > 7) suppressClick.current = true;
    setOffset(Math.max(0,Math.min(start.travel,distance)) * direction);
  }

  function finish(event:PointerEvent<HTMLButtonElement>,commit:boolean) {
    const start = drag.current;
    if (start?.id !== event.pointerId) return;
    const distance = (event.clientX - start.x) * direction;
    drag.current = null;
    setOffset(0);
    setSliding(false);
    suppressClick.current ||= Math.abs(distance) > 7 || !commit;
    if (commit && !disabled && distance >= start.travel * .82) {
      setConfirming(false);
      onConfirm();
    }
  }

  return <div className="slide-control">
    <div ref={track} className={`slide-track${reverse?" slide-reverse":""}${sliding?" is-sliding":""}${disabled?" is-disabled":""}`}>
      <span aria-hidden="true" className="slide-action-label">{language==="en"?<>{reverse?"Slide left to":"Slide right to"} <strong>{t(label)}</strong></>:<UiText text={reverse ? "Slide left to {action}" : "Slide right to {action}"} values={{action:t(label)}}/>}</span>
      <button type="button" className="slide-thumb" disabled={disabled} aria-label={t(label)} aria-expanded={confirming}
        style={{transform:`translateX(${offset}px)`}} onPointerDown={begin} onPointerMove={move}
        onPointerUp={event=>finish(event,true)} onPointerCancel={event=>finish(event,false)} onLostPointerCapture={event=>finish(event,false)}
        onClick={event=>{if(event.detail===0||!suppressClick.current)setConfirming(value=>!value);suppressClick.current=false;}}>
        <span className="slide-chevrons" aria-hidden="true"><i/><i/><i/></span>
      </button>
    </div>
    {confirming && !disabled && <div className="slide-alternative">
      <button type="button" className="plain-button" onClick={()=>{setConfirming(false);onConfirm();}}><UiText text={label}/></button>
      <button type="button" className="plain-button" onClick={()=>setConfirming(false)}><UiText text="Back"/></button>
    </div>}
  </div>;
}
