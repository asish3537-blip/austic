import Image from "next/image";
import Link from "next/link";
import {UiText} from "@/components/ui-language";
import {mealPhotos} from "@/lib/pilot-catalog";
import {FoodShortcutRail} from "@/components/food-shortcut-rail";

const choices = [
  ["Dalma",mealPhotos.BASE],["Paneer",mealPhotos.CHEESE],["Chicken",mealPhotos.CHICKEN],
  ["Egg",mealPhotos.EGG],["Mushroom",mealPhotos.MUSHROOM],["Mutton",mealPhotos.MUTTON]
] as const;

export function MealShortcuts({customer=false}:{customer?:boolean}){
  return <FoodShortcutRail>
    {choices.map(([dish,src])=><Link key={dish} href={customer?"/customer/dashboard?q="+dish+"#customer-discover":"/browse?q="+dish+"#nearby-kitchens"}>
      <Image src={src} width={64} height={64} alt=""/><UiText text={dish}/>
    </Link>)}
    {customer&&<>
      <Link href="/customer/marketplace#product-catalog"><Image src="/assets/home-homemade-v2.webp" width={64} height={64} alt=""/><UiText text="Homemade Products"/></Link>
      <Link href="/school-tiffins"><Image src="/assets/scoofoo-school-poster-v2.webp" width={64} height={64} alt=""/><UiText text="School Tiffins"/></Link>
    </>}
  </FoodShortcutRail>;
}
