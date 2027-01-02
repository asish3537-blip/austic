"use client";

import { MealLayoutToggle, type MealLayout } from "./meal-layout";
import { useUiLanguage } from "./ui-language";
import "./menu-results-tools.css";

type Props = {
  title: string;
  diet: string;
  onDiet: (diet: string) => void;
  view: MealLayout;
  onView: (view: MealLayout) => void;
};

export function MenuResultsTools({ title, diet, onDiet, view, onView }: Props) {
  const { t } = useUiLanguage();
  return <div className="menu-results-tools">
    <h3>{title}</h3>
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
    <MealLayoutToggle view={view} onChange={onView} />
  </div>;
}
