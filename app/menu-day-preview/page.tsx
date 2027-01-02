import {notFound} from "next/navigation";
import {CustomerMenuHome} from "@/components/customer-menu-home";
import type {CustomerKitchen,KitchenMeal} from "@/lib/customer-kitchen-types";
import "@/components/order-choice.css";

export const dynamic="force-dynamic";
export const metadata={title:"Daily menu preview",robots:{index:false,follow:false}};

export default async function MenuPreview({searchParams}:{searchParams:Promise<{day?:string}>}){
  if(process.env.VERCEL_ENV!=="preview")notFound();
  const day=(await searchParams).day==="3"?"2027-01-03":"2027-01-02";
  const meal=(name:string,date:number,veg:boolean,single=true,servings=8):KitchenMeal=>({
    name,menuId:name+date,id:name+date,serviceDate:"2027-01-0"+date,
    oneTimeOnly:single,deliveryTime:"12:30",mealPeriod:"LUNCH",components:[],tier:"BASE",
    price:veg?60:102,category:veg?"VEGETARIAN":"NON_VEGETARIAN",servings
  });
  const kitchens:CustomerKitchen[]=[
    {id:"demo-a",name:"Demo Kitchen",motherName:"Demo",city:"Bhubaneswar",locality:"Kesura",cuisine:"Odia",rating:4.7,canDeliver:true,
     meals:[meal("Chuda Santula",2,true),meal("Desi chicken meal",2,false),meal("Pakhala",3,true),meal("Fish curry",4,false,true,0),
       ...[3,4,5].map(date=>meal("Dalma lunch",date,true,false))]},
    {id:"demo-b",name:"Sample Kitchen",motherName:"Demo",city:"Bhubaneswar",locality:"Patia",cuisine:"North Indian",rating:4.5,canDeliver:true,
     meals:[meal("Roti and paneer",2,true),meal("Chicken curry rice",4,false),meal("Paratha",3,true)]}
  ];
  return <div className="role-app-shell role-customer"><main className="dashboard-shell customer-dashboard customer-discovery-home customer-ordering-home">
    <p>Preview only · Sample menus · {day} IST · <a href="?day=2">2 Jan</a> · <a href="?day=3">3 Jan</a></p>
    <CustomerMenuHome kitchens={kitchens} hasPin available deliveryArea="Kesura" initialMode="once" initialDiet="all" initialQuery="" today={day} />
  </main></div>;
}
