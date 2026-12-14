import Image from "next/image";
import Link from "next/link";
import {UiText} from "@/components/ui-language";
import {mealPhotos} from "@/lib/pilot-catalog";

const choices = [
  ["Dalma",mealPhotos.BASE],["Paneer",mealPhotos.CHEESE],["Chicken",mealPhotos.CHICKEN],
  ["Egg",mealPhotos.EGG],["Mushroom",mealPhotos.MUSHROOM],["Mutton",mealPhotos.MUTTON]
] as const;

export function MealShortcuts({customer=false}:{customer?:boolean}){
  return <nav className="meal-rail" aria-label="Search by dish">
    {choices.map(([dish,src])=><Link key={dish} href={customer?"/customer/dashboard?q="+dish+"#customer-discover":"/browse?q="+dish+"#nearby-kitchens"}>
      <Image src={src} width={64} height={64} alt=""/><UiText text={dish}/>
    </Link>)}
  </nav>;
}
