"use client";
import {UiText,useUiLanguage} from "@/components/ui-language";

export type NotificationFeedView = "latest" | "new";

export function NotificationFeedTabs({view,newCount,onViewChange,compact=false}:{view:NotificationFeedView;newCount:number;compact?:boolean;onViewChange:(view:NotificationFeedView)=>void}){
  const {t}=useUiLanguage();
  return <div className="notification-feed-tabs" role="group" aria-label={t("Notification view")}>
    <button type="button" className="notification-filter" aria-pressed={view==="latest"} onClick={()=>onViewChange("latest")}>
      <span className="notification-filter-label"><UiText text={compact?"Recent updates":"All updates"}/></span>
    </button>
    <button type="button" className="notification-filter" aria-pressed={view==="new"} onClick={()=>onViewChange("new")}>
      <span className="notification-filter-label"><UiText text="New updates"/></span>
      <b className="notification-filter-count">{newCount}</b>
    </button>
  </div>;
}
