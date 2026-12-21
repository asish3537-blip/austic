"use client";
import {UiText,useUiLanguage} from "@/components/ui-language";

export type NotificationFeedView = "latest" | "new" | "active";

export function NotificationFeedTabs({view,newCount,onViewChange,compact=false,showActive=false}:{view:NotificationFeedView;newCount:number;compact?:boolean;showActive?:boolean;onViewChange:(view:NotificationFeedView)=>void}){
  const {t}=useUiLanguage();
  return <div className="notification-feed-tabs" role="group" aria-label={t("Notification view")}>
    {showActive&&<button type="button" className="notification-filter" aria-pressed={view==="active"} onClick={()=>onViewChange("active")}>
      <span className="notification-filter-label"><UiText text="Active orders"/></span>
    </button>}
    <button type="button" className="notification-filter" aria-pressed={view==="latest"} onClick={()=>onViewChange("latest")}>
      <span className="notification-filter-label"><UiText text={compact?"Recent updates":"All updates"}/></span>
    </button>
    <button type="button" className="notification-filter" aria-pressed={view==="new"} onClick={()=>onViewChange("new")}>
      <span className="notification-filter-label"><UiText text="New updates"/></span>
      <b className="notification-filter-count">{newCount}</b>
    </button>
  </div>;
}
