"use client";

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { UiText, useUiLanguage } from "@/components/ui-language";

export function CatalogDetail({ title, trigger = "View details", children, busy = false, defaultOpen = false, onOpen, triggerContent, wholeCard=false }: {
  title: string;
  trigger?: string;
  triggerContent?:ReactNode;
  wholeCard?:boolean;
  children: (close: () => void) => ReactNode;
  busy?: boolean;
  defaultOpen?: boolean;
  onOpen?: () => void;
}) {
  const { t } = useUiLanguage();
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(defaultOpen);
  const close = useCallback(() => setOpen(false), []);
  useEffect(() => { if(open)dialog.current?.showModal();else dialog.current?.close(); }, [open]);
  return <>
    <button className={"catalog-detail-trigger"+(wholeCard?" pk-meal-card-trigger":"")} aria-haspopup="dialog" type="button" onClick={() => {
      onOpen?.();
      setOpen(true);

    }}>{wholeCard?<span className="visually-hidden">{t(trigger)}</span>:triggerContent??t(trigger)}<span className="visually-hidden"> · {title}</span></button>
    <dialog className="catalog-detail-dialog" ref={dialog} aria-labelledby={id} onClose={() => setOpen(false)} onCancel={event => {
      if (busy) event.preventDefault();
    }}>
      <div className="catalog-detail-header">
        <h2 id={id}>{title}</h2>
        <button type="button" disabled={busy} onClick={close}><UiText text="Close"/></button>
      </div>
      {open && children(close)}
    </dialog>
  </>;
}
