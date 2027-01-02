"use client";
import Link from "next/link";
import {AppIcon} from "./app-icon";
import type {ReactNode} from "react";

/** One restrained reminder surface for every operational role. */
export function ReminderStrip({children,href,onOpen,label}:{children:ReactNode;href?:string;onOpen?:()=>void;label?:string}){
 const body=<><AppIcon name="bell"/><span className="pk-reminder-copy">{children}</span>{(href||onOpen)&&<span className="pk-reminder-chevron" aria-hidden="true">›</span>}</>;
 return href?<Link href={href} className="workspace-message pk-reminder-strip" aria-label={label} title={label}>{body}</Link>:
  onOpen?<button type="button" className="workspace-message pk-reminder-strip" onClick={onOpen} aria-label={label} title={label}>{body}</button>:
  <p className="workspace-message pk-reminder-strip" role="status">{body}</p>;
}
