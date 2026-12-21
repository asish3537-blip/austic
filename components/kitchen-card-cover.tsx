"use client";

import { useState } from "react";
import { MealCatalogPhoto } from "./catalog-meal";
import { UiText } from "./ui-language";

export function KitchenCardCover({ name, image, kind, tier, sample = false }: { name: string; image?: string; kind?: "photo" | "logo"; tier?: string; sample?: boolean }) {
  const [failed, setFailed] = useState("");
  const hasImage = Boolean(image && image !== failed);
  return <div className={"kitchen-card-cover" + (hasImage && kind === "logo" ? " kitchen-card-logo" : "")}>
    {hasImage ? <>
      {/* The image is the existing validated kitchen branding upload, not a stock portrait. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="kitchen-card-upload" src={image} alt={kind === "logo" ? name + " logo" : name + " kitchen profile photo"} loading="lazy" onError={() => setFailed(image || "")}/>
      <span className="kitchen-card-photo-label"><UiText text={kind === "logo" ? "Kitchen logo" : "Kitchen profile photo"}/></span>
    </> : <MealCatalogPhoto tier={tier}/>}
    {sample ? <span className="kitchen-card-trust kitchen-card-sample"><UiText text="Practice kitchen"/></span> : <span className="kitchen-card-trust"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M12 3 4 6v6c0 4 4 7 8 9 4-2 8-5 8-9V6l-8-3Z"/><path d="m8 12 3 3 5-5"/></svg><UiText text="Approved kitchen"/></span>}
  </div>;
}

export function KitchenCuisineTags({ cuisine, hasVeg, hasNonVeg }: {cuisine: string; hasVeg: boolean; hasNonVeg: boolean}) {
  const tags = cuisine.split(/[·,]/).map(value => value.trim()).filter(Boolean).slice(0, 3);
  if (hasVeg) tags.push("Vegetarian");
  if (hasNonVeg) tags.push("Non-veg");
  return <div className="kitchen-card-tags">{[...new Set(tags)].map(tag => <span key={tag}><UiText text={tag}/></span>)}</div>;
}
