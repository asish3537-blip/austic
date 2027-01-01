"use client";
import {createContext,useContext,useRef,useState} from "react";
import {RazorpayPayment} from "./razorpay-payment";
import {UiText} from "./ui-language";

const BookingMode=createContext(false);
export const useBookingMode=()=>useContext(BookingMode);
type Launch=({subscriptionId:string}|{orderId:string})&{expectedPaise:number};
const LaunchContext=createContext<{start:(target:Launch)=>void;active:boolean}>({start:()=>{},active:false});
export const usePaymentLaunch=()=>useContext(LaunchContext);
export function MealBookingMode({enabled,children}:{enabled:boolean;children:React.ReactNode}){
 const [target,setTarget]=useState<Launch|null>(null);
 const [finished,setFinished]=useState(false);
 const lock=useRef(false);
 function start(next:Launch){
  if(lock.current||!Number.isSafeInteger(next.expectedPaise)||next.expectedPaise<=0)return;
  lock.current=true;setFinished(false);setTarget(next);
 }
 function close(){
  lock.current=false;setTarget(null);setFinished(false);
  window.dispatchEvent(new Event("paustik-cart-refresh"));
  window.dispatchEvent(new Event("paustik-notifications-changed"));
 }
 return <BookingMode.Provider value={enabled}><LaunchContext.Provider value={{start,active:!!target}}>
  {children}
  {target&&<aside className="pk-payment-launch" role="status">
   <RazorpayPayment {...target} launchOnce onSettled={()=>setFinished(true)}/>
   {finished&&<button type="button" className="button button-quiet" onClick={close}><UiText text="Close"/></button>}
  </aside>}
 </LaunchContext.Provider></BookingMode.Provider>;
}
