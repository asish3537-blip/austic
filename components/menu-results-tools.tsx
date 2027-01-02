"use client";

import { MealLayoutToggle, type MealLayout } from "./meal-layout";
import { useUiLanguage } from "./ui-language";
import "./menu-results-tools.css";

type Props = {
  title: string;
  regions: string[];
  region: string;
  onRegion: (region: string) => void;
  diet: string;
  onDiet: (diet: string) => void;
  view: MealLayout;
  onView: (view: MealLayout) => void;
};

export function MenuResultsTools({ title, regions, region, onRegion, diet, onDiet, view, onView }: Props) {
  const { t } = useUiLanguage();
  return <div className="menu-results-tools">
    <h3>{title}</h3>
    <div className="menu-results-actions">
      <MealLayoutToggle view={view} onChange={onView} />
      {regions.length > 0 && <label className="menu-region" data-active={Boolean(region)} title={region || t("Region")}>
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/>
        </svg>
        <span aria-hidden="true">{t("Region")}</span>
        <select aria-label={t("Region")} value={region} onChange={e => onRegion(e.target.value)}>
          <option value="">{t("All regions")}</option>
          {regions.map(name => <option key={name} value={name}>{name}</option>)}
        </select>
      </label>}
      <div className="menu-results-diet" role="group" aria-label={t("Meal preference")}>
        {(["vegetarian", "non-vegetarian"] as const).map(value => {
          const veg = value === "vegetarian", label = t(veg ? "Veg" : "Non-veg");
          return <button type="button" key={value} aria-label={label} title={label}
            aria-pressed={diet === value} onClick={() => onDiet(diet === value ? "all" : value)}>
            <span aria-hidden="true" className={"menu-diet-mark " + (veg ? "is-veg" : "is-nonveg")} />
            <span>{label}</span>
          </button>;
        })}
      </div>
    </div>
  </div>;
}
