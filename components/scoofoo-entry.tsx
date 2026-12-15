"use client";

import { useId, useRef, useState } from "react";
import Image from "next/image";
import { AppIcon } from "@/components/app-icon";
import { ScoofooWordmark } from "@/components/scoofoo-wordmark";
import { UiText } from "@/components/ui-language";

export function ScoofooEntry({ nav = false }: { nav?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [open, setOpen] = useState(false);
  return <>
    <button className={nav ? "scoofoo-nav-button" : "scoofoo-entry-button"} type="button" aria-haspopup="dialog" aria-expanded={open} onClick={() => { dialog.current?.showModal(); setOpen(true); }}>
      <span className="app-nav-icon"><AppIcon name="school"/></span>
      <span className="app-nav-label"><UiText text={nav ? "ScooFoo" : "Explore ScooFoo"}/></span>
    </button>
    <dialog className="scoofoo-install-dialog" ref={dialog} aria-labelledby={id} onClose={() => setOpen(false)}>
      <button type="button" className="scoofoo-install-close" onClick={() => dialog.current?.close()}><UiText text="Close"/></button>
      <div className="scoofoo-install-visual"><Image className="scoofoo-install-art" src="/assets/scoofoo-school-poster-v2.webp" width={800} height={450} alt=""/><p><UiText text="Home → Reception → Lunch"/></p></div>
      <div className="scoofoo-install-copy">
        <h2 id={id}><ScoofooWordmark/></h2>
        <p><UiText text="Home-packed tiffins, collected from you and handed to school reception before lunch."/></p>
        <a className="sf-button" href="/scoofoo/install" target="_blank" rel="noopener"><UiText text="Install ScooFoo now"/></a>
      </div>
    </dialog>
  </>;
}
